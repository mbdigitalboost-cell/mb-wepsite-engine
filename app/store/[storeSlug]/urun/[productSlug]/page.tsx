import { storeBase, storeHref } from "@/lib/sites/store-href";
import { notFound, permanentRedirect } from "next/navigation";
import { searchParamsToQuery, slugRedirectTarget } from "@/lib/commerce/public/slug-redirect";
import { resolveSlugRedirect } from "@/lib/commerce/public/slug-redirect-server";
import type { Metadata } from "next";
import { buildStorePageMetadata, shareImageVersion, storePageUrl } from "@/lib/sites/store-metadata";
import { breadcrumbJsonLd, productJsonLd } from "@/lib/seo/store-structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import { variantEffectivePrice } from "@/lib/commerce/pricing";
import Link from "next/link";
import { Check } from "lucide-react";
import { storefrontDisplayClasses, storefrontMonoClasses } from "@/lib/utils/storefront-typography";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { getShippingFeeSettings } from "@/lib/commerce/public/shipping-fee-settings";
import { getStorefrontTexts } from "@/lib/commerce/public/storefront-texts";
import { ownProductionBadge } from "@/lib/commerce/storefront-texts";
import {
  getPublicProductBySlug,
  getPublicProductImages,
  getPublicProductOptions,
  getPublicProductVariants,
  getPublicProductAddons,
  getPublicProductInventory,
  getPublicProducts,
  getPublicBestSellingProducts,
} from "@/lib/commerce/public/products";
import { toListingProducts } from "@/lib/commerce/public/listing";
import { galleryImages } from "@/lib/commerce/gallery-selection";
import { getPurchaseInfo } from "@/lib/commerce/public/purchase-info";
import { getStorefrontShowcase } from "@/lib/commerce/public/storefront-showcases";
import { getWelcomeDiscountPercent } from "@/lib/commerce/welcome-discount";
import { buildCampaignBanners } from "@/lib/commerce/campaign-banners";
import { createSupabaseStorefrontServerClient } from "@/lib/supabase/storefront-server";
import { pickProductPageRecommendations, relatedProductsHeading } from "@/lib/commerce/related-products";
import { getPublicCategories } from "@/lib/commerce/public/categories";
import { StoreContainer } from "@/components/commerce/public/store-container";
import { StorefrontCtaBand } from "@/components/commerce/public/storefront-cta-band";
import { ProductCardSection } from "@/components/commerce/public/product-card";
import { PurchaseInfoDetails } from "@/components/commerce/public/purchase-info-boxes";
import { CampaignBanners } from "@/components/commerce/public/campaign-banners";
import { ProductDetailClient } from "./product-detail-client";
import { getPublicStorePatterns } from "@/lib/commerce/public/patterns";
import { ProductDescriptionTabs } from "./product-description-tabs";


/**
 * Faz 25 — açıklamayı paragraflara ve özellik kartlarına ayırır. Ayrı bir
 * "özellikler" alanı şemada YOK. Boş satırla ayrılmış her blok:
 *  - satırları "-", "•", "*", "✓" ya da "1." ile başlıyorsa → özellik kartları;
 *  - 2+ satırdan oluşup hiçbir satırı nokta/ünlem/soru ile bitmiyorsa (admin'in
 *    alt alta yazdığı kısa liste, ör. "Dayanıklı kydex malzeme") → özellik kartları;
 *  - ":" ile biten tek satırlık başlık ("Öne Çıkan Özellikler:") özellik
 *    ızgarası zaten başlık taşıdığı için atlanır;
 *  - geri kalanı paragraf. Hiç madde yoksa ızgara çıkmaz.
 */
function splitDescription(description: string | null): { paragraphs: string[]; features: string[] } {
  if (!description) return { paragraphs: [], features: [] };
  const paragraphs: string[] = [];
  const features: string[] = [];
  const blocks = description
    .split(/\r?\n\s*\r?\n/)
    .map((block) => block.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0);
  const bulletPattern = /^(?:[-•*✓✔]|\d+[.)])\s+(.*)$/u;
  for (const lines of blocks) {
    if (lines.every((line) => bulletPattern.test(line))) {
      for (const line of lines) features.push(line.match(bulletPattern)?.[1] ?? line);
    } else if (lines.length >= 2 && lines.every((line) => !/[.!?]$/.test(line))) {
      features.push(...lines);
    } else if (lines.length === 1 && lines[0].endsWith(":")) {
      continue;
    } else {
      paragraphs.push(lines.join(" "));
    }
  }
  return { paragraphs, features };
}

/** Faz 28 — başlık, açıklama, mutlak canonical + OG url (lib/sites/store-metadata.ts). */
export async function generateMetadata({ params }: { params: Promise<{ storeSlug: string; productSlug: string }> }): Promise<Metadata> {
  const { storeSlug, productSlug } = await params;
  const store = await getStoreBySlug(storeSlug);
  const product = store ? await getPublicProductBySlug(store.id, productSlug) : null;
  if (!store || !product) return {};
  return buildStorePageMetadata({
    storeSlug,
    path: `/urun/${product.slug}`,
    storeName: store.name,
    title: product.seoTitle ?? product.name,
    description: product.seoDescription ?? product.shortDescription,
    imagePath: `/paylasim/urun/${product.slug}?v=${shareImageVersion(product.name, product.display.price, product.display.compareAtPrice)}`,
  });
}

/**
 * FAZ 2C-3 STEP 22, configurator mounted in FAZ 1 (mağaza sepeti) —
 * product detail. `stock` (raw count) is never rendered — see
 * lib/commerce/public/products.ts's own field-contract comment for why
 * (raw inventory counts aren't exposed to the storefront); ProductConfigurator
 * only ever shows a derived inStock boolean, at the variant/addon level.
 *
 * Faz 12 devamı (Part A) — v2 koyu tema. Bu sayfa Faz 1'de (v2 brief'inden
 * ÇOK önce) yazılmıştı ve bugüne kadar hiç dokunulmamıştı — hâlâ tamamen
 * eski/açık temaydı (grep'le teyit edildi: hiçbir v2 token'ı yoktu).
 * Breadcrumb ("Ana Sayfa · Kategori · Ürün") GERÇEK veriden: product.categoryId
 * -> getPublicCategories(store.id) içinden eşleşen satır (ayrı bir
 * getPublicCategoryById fonksiyonu YOK, mevcut "tüm kategorileri çek, id'ye
 * göre bul" deseni zaten başka sayfalarda da kullanılıyor — yeni bir DB
 * fonksiyonu icat etmek yerine). Kategori silinmiş/kaldırılmışsa (nadir)
 * breadcrumb'ta sadece "Ana Sayfa · Ürün Adı" görünür, hata vermez.
 *
 * StorefrontCtaBand (components/commerce/public/storefront-cta-band.tsx —
 * daha önce "Silahını Seç" akışına özel, SilahiniSecCtaBand adındaydı; bu
 * sayfa da onu çağırınca isim artık yanıltıcıydı, bu yüzden genelleştirildi,
 * davranışı DEĞİŞMEDİ) sayfanın en altına AYNEN yeniden kullanıldı — yeni
 * bir bileşen yazılmadı.
 *
 * Faz 12 devamı (2. tur, Part A) — "Çok Satanlar" (getPublicBestSellingProducts,
 * gerçek order_items satış adedi) ve "Benzer Ürünler" (aynı kategori,
 * getPublicProducts'ın var olan categoryId filtresi) bölümleri eklendi —
 * ikisi de görüntülenen ürün HARİÇ, gerçek veri yoksa (sipariş yok / aynı
 * kategoride başka ürün yok) hiç render edilmiyor (bkz. ProductImageCardGrid'in
 * kendi doc comment'i).
 */
export default async function StoreProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string; productSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { storeSlug, productSlug } = await params;

  const store = await getStoreBySlug(storeSlug);
  if (!store) notFound();

  const product = await getPublicProductBySlug(store.id, productSlug);
  if (!product) {
    // Saglamlik 2 — kayit yoksa eski bir adres olabilir: 308 ile guncel adrese, degilse 404.
    // searchParams yalnız bu dalda okunur (bulunan ürün yolu ona dokunmaz); sorgu parametreleri korunur.
    const target = slugRedirectTarget(productSlug, await resolveSlugRedirect(store.id, "product", productSlug));
    if (target) permanentRedirect(`${storeHref(storeSlug, `/urun/${target}`)}${searchParamsToQuery(await searchParams)}`);
    notFound();
  }

  // Vitrin V4 B.1 — TÜM görseller kalıcı mağaza adresiyle (/gorsel/urun/<id>/<ad>);
  // imza yok. Galeri seçimi client'ta yapılır (lib/commerce/gallery-selection.ts).
  const [images, optionGroups, variants, addons, categories, inventory, shippingSettings, storefrontTexts] = await Promise.all([
    getPublicProductImages(store.id, product.id, { base: storeBase(storeSlug), productSlug: product.slug }),
    getPublicProductOptions(store.id, product.id),
    getPublicProductVariants(store.id, product.id),
    getPublicProductAddons(store.id, product.id),
    getPublicCategories(store.id),
    getPublicProductInventory(store.id, product.id),
    getShippingFeeSettings(store.id),
    // Faz 39 — "kendi üretim" rozeti mağazanın kendi ayarından (boşsa rozet yok).
    getStorefrontTexts(store.id),
  ]);
  // Özel desen listesi yalnız desen isteyen bir değeri olan üründe çekilir.
  const patterns = optionGroups.some((group) => group.values.some((value) => value.requiresPattern)) ? await getPublicStorePatterns(store.id) : [];
  const category = categories.find((c) => c.id === product.categoryId) ?? null;
  const { paragraphs, features } = splitDescription(product.description);
  const models = product.models ?? [];
  const technicalRows = [
    product.brand ? { label: "Marka", value: product.brand.name } : null,
    models.length > 0 ? { label: "Uyumlu modeller", value: models.join(", ") } : null,
    inventory?.sku ? { label: "Stok kodu", value: inventory.sku } : null,
    inventory?.barcode ? { label: "Barkod", value: inventory.barcode } : null,
  ].filter((row): row is { label: string; value: string } => row !== null);

  // "Çok Satanlar" / "Benzer Ürünler" — görüntülenen üründen HARİÇ, gerçek
  // veriden (sahte ürün YOK). Vitrin V1 — Benzer Ürünler 4'ten azsa sırayla
  // aynı marka → Çok Satanlar → en yeni aktif ürünlerle tamamlanır
  // (pickRelatedProducts); başlık yedeğe göre değişir. Kart görselleri iki
  // liste için TEK okumayla (toListingProducts: 1 sorgu + 1 toplu imzalama).
  // Vitrin V3 — kampanya kartları yalnız vitrini bunu açan mağazada. Sayılar
  // ayardan: havale = purchaseInfo (Havale/EFT hesap bilgisi yoksa 0), hoş
  // geldin = store_settings, kargo = store_shipping_fee_settings. Hoş geldin
  // kartı oturum açmış ziyaretçiye gösterilmez (layout'la aynı oturum okuması).
  const showCampaignBanners = getStorefrontShowcase(storeSlug)?.campaignBanners === true;
  const [bestSellersRaw, sameCategoryRaw, sameBrandRaw, newestRaw, purchaseInfo, welcomeDiscountPercent, isLoggedIn] = await Promise.all([
    getPublicBestSellingProducts(store.id, 5),
    product.categoryId ? getPublicProducts(store.id, { categoryId: product.categoryId }) : Promise.resolve([]),
    product.brandId ? getPublicProducts(store.id, { brandId: product.brandId }) : Promise.resolve([]),
    getPublicProducts(store.id, { sort: "newest" }),
    getPurchaseInfo(store, shippingSettings),
    showCampaignBanners ? getWelcomeDiscountPercent(store.id) : Promise.resolve(0),
    showCampaignBanners
      ? createSupabaseStorefrontServerClient()
          .then((supabase) => supabase.auth.getUser())
          .then(({ data }) => Boolean(data.user))
          .catch(() => false)
      : Promise.resolve(false),
  ]);
  const campaignBanners = showCampaignBanners
    ? buildCampaignBanners({
        bankTransferDiscountPercent: purchaseInfo.payments.bankTransferDiscountPercent,
        welcomeDiscountPercent,
        isLoggedIn,
        freeShippingThreshold: shippingSettings.freeShippingThreshold,
        shippingFee: shippingSettings.shippingFee,
      })
    : [];
  // Çok Satanlar 4'ten azsa gizlenir; gösterilenler Benzer Ürünler'de tekrar etmez.
  const recommendations = pickProductPageRecommendations(
    product.id,
    bestSellersRaw,
    sameCategoryRaw,
    [sameBrandRaw, bestSellersRaw, newestRaw],
    4,
  );
  const bestSellers = recommendations.bestSellers;
  const related = { products: recommendations.related, usedFallback: recommendations.usedFallback };
  const listingById = new Map(
    (await toListingProducts(store, [...bestSellers, ...related.products])).map((p) => [p.id, p]),
  );
  const bestSellerCards = bestSellers.map((p) => listingById.get(p.id)).filter((p) => p !== undefined);
  const relatedCards = related.products.map((p) => listingById.get(p.id)).filter((p) => p !== undefined);
  const returnsHref = `${storeBase(storeSlug)}/iade-ve-cayma`;

  // Faz 37 — Product + Offer (vitrin fiyatı Faz 34, TRY, stok, kalıcı paylaşım görseli,
  // SKU/GTIN=barkod, marka) ve BreadcrumbList. Puan/yorum YOK.
  const productUrl = storePageUrl(storeSlug, `/urun/${product.slug}`);
  const effectivePrices = variants.map((variant) => variantEffectivePrice(product.price, product.compareAtPrice, variant).price);
  const inStock = variants.length > 0 ? variants.some((variant) => variant.inStock) : !inventory?.trackInventory || (inventory?.stock ?? 0) > 0;
  // Vitrin V4 B.2 — görseller kalıcı mutlak adresler (birincil önce); marka/üretici = mağaza
  // (ürünler mağazanın kendi üretimi; uyumlu silah markası "Marka" satırında kalır);
  // iade süresi yayımlanmış İade ve Cayma metninden, kargo mağazanın ayarından.
  const base = storeBase(storeSlug);
  const structuredImages = galleryImages(images)
    .map((image) => (image.url ? storePageUrl(storeSlug, image.url.slice(base.length)) : null))
    .filter((url): url is string => url !== null);
  const productStructured = productJsonLd({
    name: product.name,
    description: product.description ?? product.seoDescription ?? product.shortDescription,
    url: productUrl,
    images: structuredImages,
    sku: inventory?.sku ?? null,
    barcode: inventory?.barcode ?? null,
    brandName: store.name,
    price: product.display.price,
    highPrice: effectivePrices.length > 0 ? Math.max(...effectivePrices) : null,
    inStock,
    sellerName: store.name,
    returnDays: purchaseInfo.returns?.withdrawalDays ?? null,
    shipping: { fee: shippingSettings.shippingFee, freeShippingThreshold: shippingSettings.freeShippingThreshold },
  });
  const breadcrumb = breadcrumbJsonLd([
    { name: "Ana Sayfa", url: storePageUrl(storeSlug, "") },
    ...(category ? [{ name: category.name, url: storePageUrl(storeSlug, `/kategori/${category.slug}`) }] : []),
    { name: product.name, url: productUrl },
  ]);

  return (
    <div className="min-h-screen bg-[#0A0A0A] pb-24 lg:pb-0">
      <JsonLd data={productStructured} />
      <JsonLd data={breadcrumb} />
      <StoreContainer className="py-10">
        <nav aria-label="Breadcrumb" className={`${storefrontMonoClasses} flex flex-wrap items-center gap-1.5 text-xs text-[#6B6B6B]`}>
          <Link href={storeHref(storeSlug)} className="hover:text-[#F5F5F5] hover:underline">
            Ana Sayfa
          </Link>
          {category ? (
            <>
              <span aria-hidden="true">/</span>
              <Link href={`${storeBase(storeSlug)}/kategori/${category.slug}`} className="hover:text-[#F5F5F5] hover:underline">
                {category.name}
              </Link>
            </>
          ) : null}
          <span aria-hidden="true">/</span>
          <span className="text-[#A3A3A3]">{product.name}</span>
        </nav>

        <ProductDetailClient
          productId={product.id}
          productSlug={product.slug}
          productName={product.name}
          brandName={product.brand?.name ?? null}
          shortDescription={product.shortDescription}
          productPrice={product.price}
          productCompareAtPrice={product.compareAtPrice}
          images={images}
          optionGroups={optionGroups}
          variants={variants}
          addons={addons}
          inventory={inventory}
          models={models}
          ownProductionBadge={ownProductionBadge(storefrontTexts)}
          shippingSettings={shippingSettings}
          purchaseInfo={purchaseInfo}
          returnsHref={returnsHref}
          video={product.video}
          patterns={patterns}
        />

        {/*
          Vitrin V1 — açıklama alanı galeri + satın alma bloğunun ALTINDA, tam
          genişlik ve sekmeli (Açıklama | Teknik Bilgi | Kargo ve İade). Yalnız
          gerçek alanlar; içeriği olmayan sekme eklenmez. Puan/yorum/teslim süresi YOK.
        */}
        <ProductDescriptionTabs
          tabs={[
            ...(paragraphs.length > 0 || features.length > 0
              ? [
                  {
                    id: "aciklama",
                    label: "Açıklama",
                    content: (
                      <div className="max-w-4xl">
                        {paragraphs.map((paragraph, index) => (
                          <p key={index} className="mt-3 text-sm leading-relaxed text-[#A3A3A3] first:mt-0">
                            {paragraph}
                          </p>
                        ))}
                        {features.length > 0 ? (
                          <h3 className={`${storefrontDisplayClasses} mt-6 text-sm font-semibold text-[#F5F5F5] first:mt-0`}>Öne Çıkan Özellikler</h3>
                        ) : null}
                        {features.length > 0 ? (
                          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                            {features.map((feature) => (
                              <li key={feature} className="flex items-start gap-3 rounded-[12px] border border-[#292929] bg-[#171717] p-4 text-sm text-[#F5F5F5]">
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-(--store-accent-soft) text-(--store-accent-text)">
                                  <Check size={13} strokeWidth={3} aria-hidden="true" />
                                </span>
                                {feature}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    ),
                  },
                ]
              : []),
            ...(technicalRows.length > 0
              ? [
                  {
                    id: "teknik",
                    label: "Teknik Bilgi",
                    content: (
                      <dl className="max-w-2xl divide-y divide-[#292929] text-sm">
                        {technicalRows.map((row) => (
                          <div key={row.label} className="flex justify-between gap-4 py-2.5">
                            <dt className="text-[#A3A3A3]">{row.label}</dt>
                            <dd className={`${storefrontMonoClasses} text-right text-[#F5F5F5]`}>{row.value}</dd>
                          </div>
                        ))}
                      </dl>
                    ),
                  },
                ]
              : []),
            ...(purchaseInfo.shipping || purchaseInfo.returns
              ? [{ id: "kargo-iade", label: "Kargo ve İade", content: <PurchaseInfoDetails info={purchaseInfo} returnsHref={returnsHref} /> }]
              : []),
          ]}
        />

        {/* Vitrin V3 — kampanya kartları: açıklama sekmelerinin altı, ürün önerilerinin üstü. */}
        <CampaignBanners storeSlug={storeSlug} banners={campaignBanners} className="mt-12" />

        {/* Ürün bilgisinin ALTINA, StorefrontCtaBand'in ÜSTÜNE — bant sayfanın kapanışı olarak en altta kalıyor. */}
        <ProductCardSection storeSlug={storeSlug} heading="Çok Satanlar" products={bestSellerCards} shippingSettings={shippingSettings} />
        <ProductCardSection
          storeSlug={storeSlug}
          heading={relatedProductsHeading(related.usedFallback)}
          products={relatedCards}
          shippingSettings={shippingSettings}
        />
      </StoreContainer>

      <div className="mt-16">
        <StorefrontCtaBand storeId={store.id} storeSlug={storeSlug} />
      </div>
    </div>
  );
}
