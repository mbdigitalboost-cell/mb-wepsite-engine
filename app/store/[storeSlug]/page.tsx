import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildStorePageMetadata, storePageUrl } from "@/lib/sites/store-metadata";
import { onlineStoreJsonLd, webSiteJsonLd } from "@/lib/seo/store-structured-data";
import { getReturnsEnabled } from "@/lib/commerce/returns/service";
import { JsonLd } from "@/components/seo/json-ld";
import { getSellerIdentity } from "@/lib/legal/store-legal";
import { resolveStoreLogoUrl } from "@/lib/commerce/public/store-brand-assets";
import { getStorefrontShowcase } from "@/lib/commerce/public/storefront-showcases";
import { ProductCardGrid } from "@/components/commerce/public/product-card";
import { toListingProducts } from "@/lib/commerce/public/listing";
import { getVisiblePublicCategories } from "@/lib/commerce/public/visible-categories";
import { getStoreCategoryLinks } from "@/lib/commerce/public/category-shelves";
import { buildCategoryShelves } from "@/lib/commerce/public/category-shelves-rules";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { getShippingFeeSettings } from "@/lib/commerce/public/shipping-fee-settings";
import { freeShippingClaim } from "@/lib/commerce/shipping-fee";
import { getPublicStoreProfile } from "@/lib/commerce/public/profile";
import { getPublicStoreNavigation } from "@/lib/commerce/public/navigation";
import { getPublicStoreHomepageSections } from "@/lib/commerce/public/homepage";
import { getPublicProducts } from "@/lib/commerce/public/products";
import { getPublicBrandsWithProductCounts } from "@/lib/commerce/public/brands";
import { StoreHomepageSections } from "@/components/commerce/public/homepage-sections/store-homepage-sections";
import { StoreContainer } from "@/components/commerce/public/store-container";
import { StorefrontCtaBand } from "@/components/commerce/public/storefront-cta-band";

/** Faz 28 — mutlak canonical + OG url (lib/sites/store-metadata.ts). */
export async function generateMetadata({ params }: { params: Promise<{ storeSlug: string }> }): Promise<Metadata> {
  const { storeSlug } = await params;
  // Vitrin V4 B.3 — başlık/açıklama mağazanın SEO ayarından (store_profiles.seo_*; admin → Profil).
  // Başlık mağaza adını zaten içeriyorsa tekrar eklenmez (buildStorePageMetadata).
  // Açıklama yedeği: Faz 37 — profil açıklaması; o da boşsa mağaza adıyla kısa, uydurmasız bir cümle.
  const store = await getStoreBySlug(storeSlug);
  const profile = store ? await getPublicStoreProfile(store.id) : null;
  return buildStorePageMetadata({
    storeSlug,
    path: "",
    storeName: store?.name,
    ...(profile?.seoTitle ? { title: profile.seoTitle } : {}),
    description: profile?.seoDescription || profile?.description?.trim() || (store ? `${store.name} çevrimiçi mağazası.` : null),
    imagePath: "/paylasim",
  });
}

/**
 * Çok kiracılı mağaza ana sayfası (app/store/[storeSlug]/). Kurumsal site
 * rotalarından (app/(public)/) tamamen ayrı bir rota ağacıdır.
 *
 * Faz 39 Adım 2.4 — bu sayfa artık HİÇBİR mağazaya özel metin, görsel ya da
 * bileşen içermez. Sırayla şunları gösterir:
 *   1. mağazanın ana menüsü (admin → Gezinme),
 *   2. admin'de yayınlanmış ana sayfa bölümleri (StoreHomepageSections),
 *   3. mağazanın VİTRİNİ varsa onun ana sayfa gövdesi
 *      (lib/commerce/public/storefront-showcases.ts → lib/sites/<siteKey>/);
 *      yoksa mağazanın ürün listesi.
 */
export default async function StoreHomePage({ params }: { params: Promise<{ storeSlug: string }> }) {
  const { storeSlug } = await params;

  const store = await getStoreBySlug(storeSlug);
  if (!store) notFound();

  const [mainNav, sections, allProducts, categories, brandsWithCounts, profile, shippingSettings, returnsEnabled] = await Promise.all([
    getPublicStoreNavigation(store.id, "main"),
    getPublicStoreHomepageSections(store.id),
    getPublicProducts(store.id),
    // Vitrin V1 — yalnız aktif ürünü olan kategoriler (boş koleksiyon kartı gösterilmez).
    getVisiblePublicCategories(store.id),
    // Site Tasarımı v3 devir metni, Kısım A — eski getPublicBrandsWithProducts
    // (SADECE ürünü olan markalar) yerine getPublicBrandsWithProductCounts
    // (TÜM aktif markalar + gerçek sayım) — yeni "Silahını Seç" köprüsünün
    // SARSILMAZ/GLOCK gibi 0 ürünlü markaları da dürüstçe göstermesi için.
    getPublicBrandsWithProductCounts(store.id),
    getPublicStoreProfile(store.id),
    getShippingFeeSettings(store.id),
    getReturnsEnabled(store.id),
  ]);

  const showcase = getStorefrontShowcase(storeSlug);

  // Vitrini olan mağazada "cta" tipi bölüm genel listeden çıkarılır: vitrinin
  // kendi hero'su aynı mesajı taşır, ikisi üst üste gösterilmez (bölüm
  // veritabanında durur, yalnız burada render edilmez). Vitrini olmayan
  // mağazada bütün bölümler olduğu gibi gösterilir.
  const ctaSection = showcase ? (sections.find((section) => section.sectionTypeKey === "cta") ?? null) : null;
  const remainingSections = ctaSection ? sections.filter((section) => section.id !== ctaSection.id) : sections;

  const topLevelCategories = categories.filter((category) => category.parentId === null);
  // Vitrin için öne çıkan ürünler (admin sırasıyla ilk 4) ve Vitrin V2 kategori
  // rafları (üst kategori başına en yeni 4 ürün; bkz. category-shelves-rules.ts).
  // Sahte ürünle tamamlanmaz. Bütün kartların görselleri ve stokları TEK okumayla
  // (toListingProducts: 1 görsel sorgusu + 1 toplu imzalama); ürün başına ya da
  // raf başına imza yok. Vitrini olmayan mağazada tüm ürünler aynı kartla listelenir.
  const featuredSource = showcase ? allProducts.slice(0, 4) : allProducts;
  const [newestProducts, categoryLinks] = showcase
    ? await Promise.all([getPublicProducts(store.id, { sort: "newest" }), getStoreCategoryLinks(store.id)])
    : [[], []];
  const shelfSource = showcase
    ? buildCategoryShelves({
        topCategories: topLevelCategories,
        visibleCategories: categories,
        links: categoryLinks,
        newestProducts,
        featuredIds: new Set(featuredSource.map((product) => product.id)),
      })
    : [];
  const listingSource = [...featuredSource];
  for (const shelf of shelfSource) {
    for (const product of shelf.products) {
      if (!listingSource.some((item) => item.id === product.id)) listingSource.push(product);
    }
  }
  const listingById = new Map((await toListingProducts(store, listingSource)).map((product) => [product.id, product]));
  const featuredProductsWithImages = featuredSource.map((product) => listingById.get(product.id)).filter((product) => product !== undefined);
  const categoryShelves = shelfSource.map((shelf) => ({
    ...shelf,
    products: shelf.products.map((product) => listingById.get(product.id)).filter((product) => product !== undefined),
  }));
  const instagramUrl =
    typeof profile?.socialLinks.instagram === "string" && profile.socialLinks.instagram.trim().length > 0
      ? profile.socialLinks.instagram
      : null;

  // Faz 37 — OnlineStore yapısal verisi: satıcı kimliği (Faz 33) + profil; puan/yorum yok.
  const seller = await getSellerIdentity(store.id);
  const logo = resolveStoreLogoUrl(storeSlug, profile?.logoUrl);
  const homeUrl = storePageUrl(storeSlug, "");
  const storeJsonLd = onlineStoreJsonLd({
    name: store.name,
    legalName: seller?.legalName ?? null,
    url: homeUrl,
    logo: logo ? (logo.startsWith("http") ? logo : new URL(logo, homeUrl).toString()) : null,
    telephone: seller?.phone ?? profile?.phone ?? null,
    email: seller?.email ?? profile?.email ?? null,
    address: seller?.address ?? profile?.address ?? null,
    sameAs: instagramUrl ? [instagramUrl] : [],
  });
  // Vitrin V4 B.3 — WebSite + site içi arama (/ara?q=).
  const siteJsonLd = webSiteJsonLd({
    name: store.name,
    url: homeUrl,
    searchUrlTemplate: `${storePageUrl(storeSlug, "/ara")}?q={search_term_string}`,
  });

  return (
    <div>
      <JsonLd data={storeJsonLd} />
      <JsonLd data={siteJsonLd} />
      {mainNav.length > 0 ? (
        <StoreContainer className="py-6">
          <nav className="flex flex-wrap gap-4 text-sm">
            {mainNav.map((item) => (
              <a key={item.id} href={item.url} className="text-[#A3A3A3] hover:text-[#F5F5F5] hover:underline">
                {item.label}
              </a>
            ))}
          </nav>
        </StoreContainer>
      ) : null}

      {/* emptyState: cta bölümü vitrin hero'suna bırakıldıysa "yayınlanmış bölüm yok" mesajı bastırılır. */}
      <StoreHomepageSections sections={remainingSections} emptyState={ctaSection ? <></> : undefined} />

      {showcase ? (
        <showcase.Home
          storeSlug={storeSlug}
          brands={brandsWithCounts}
          topLevelCategories={topLevelCategories}
          featuredProducts={featuredProductsWithImages}
          categoryShelves={categoryShelves}
          shippingSettings={shippingSettings}
          instagramUrl={instagramUrl}
          freeShippingClaim={freeShippingClaim(shippingSettings)}
          returnsEnabled={returnsEnabled}
          ctaBand={<StorefrontCtaBand storeId={store.id} storeSlug={storeSlug} />}
        />
      ) : allProducts.length > 0 ? (
        <StoreContainer className="py-10">
          <h2 className="text-lg font-semibold">Ürünler</h2>
          <ProductCardGrid storeSlug={storeSlug} products={featuredProductsWithImages} shippingSettings={shippingSettings} className="mt-4" />
        </StoreContainer>
      ) : null}
    </div>
  );
}
