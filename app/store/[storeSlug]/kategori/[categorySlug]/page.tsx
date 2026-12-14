import { storeBase, storeHref } from "@/lib/sites/store-href";
import { notFound, permanentRedirect } from "next/navigation";
import { searchParamsToQuery, slugRedirectTarget } from "@/lib/commerce/public/slug-redirect";
import { resolveSlugRedirect } from "@/lib/commerce/public/slug-redirect-server";
import type { Metadata } from "next";
import { buildStorePageMetadata, shareImageVersion, storePageUrl } from "@/lib/sites/store-metadata";
import { getCategoriesWithActiveProducts } from "@/lib/seo/category-coverage-server";
import { breadcrumbJsonLd, fallbackDescription, itemListJsonLd } from "@/lib/seo/store-structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import Link from "next/link";
import Image from "next/image";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { getPublicCategoryBySlug, getPublicSubcategories } from "@/lib/commerce/public/categories";
import { getPublicBrandBySlug, getPublicBrandsForCategory } from "@/lib/commerce/public/brands";
import { getPublicProducts, type PublicProductSort } from "@/lib/commerce/public/products";
import { toListingProducts } from "@/lib/commerce/public/listing";
import { filterFilledCategories } from "@/lib/commerce/public/visible-categories";
import { getShippingFeeSettings } from "@/lib/commerce/public/shipping-fee-settings";
import { ProductCardGrid } from "@/components/commerce/public/product-card";
import { CategoryFilterBar } from "@/components/commerce/public/category-filter-bar";
import { storefrontDisplayClasses } from "@/lib/utils/storefront-typography";
import { StoreContainer } from "@/components/commerce/public/store-container";

/** Faz 28 — başlık, açıklama, mutlak canonical + OG url (filtre parametreleri canonical'a girmez). */
export async function generateMetadata({ params }: { params: Promise<{ storeSlug: string; categorySlug: string }> }): Promise<Metadata> {
  const { storeSlug, categorySlug } = await params;
  const store = await getStoreBySlug(storeSlug);
  const category = store ? await getPublicCategoryBySlug(store.id, categorySlug) : null;
  if (!store || !category) return {};
  // Faz 37 — aktif ürünü (kendisinde ya da alt kategorisinde) olmayan kategori noindex; ürün gelince kendiliğinden kalkar.
  const filled = await getCategoriesWithActiveProducts(store.id);
  return buildStorePageMetadata({
    storeSlug,
    path: `/kategori/${category.slug}`,
    storeName: store.name,
    title: category.seoTitle ?? category.name,
    description: category.seoDescription?.trim() || category.description?.trim() || fallbackDescription(category.name, store.name),
    noindex: filled !== null && !filled.has(category.id),
    imagePath: `/paylasim/kategori/${category.slug}?v=${shareImageVersion(category.name)}`,
  });
}

/**
 * FAZ 2C-3 STEP 22 / FAZ 2C-4 STEP 23 / FAZ 2C STEP 33 — category listing.
 * Resolution order per spec: store by slug → notFound() if missing →
 * category by (storeId, slug) → notFound() if missing/inactive (RLS's own
 * `categories_select_public_active`, migration 0016, is the real
 * "inactive is invisible" gate — this route adds no extra filter) →
 * subcategories (if any) + active products directly in this category.
 *
 * STEP 23's own spec: "ana kategori + alt kategoriler + ürünler
 * gösterilebilir bir veri modeli hazır olsun" — a parent category like
 * SİLAH KILIFLARI typically has no products of its own (real holsters are
 * assigned to one of its 4 children), so the subcategory list is shown
 * plainly above the grid, not just fetched-and-unused.
 *
 * STEP 33 — brand/model query-param filtering (infrastructure only, no
 * filter UI rendered — "henüz UI'ı gereksiz büyütme" per that turn's own
 * spec): `?brand=canik` resolves a brand SLUG to an id via the SAME
 * store-scoped `getPublicBrandBySlug` lookup the category itself already
 * goes through — a slug never reaches getPublicProducts directly. If
 * `?brand=` is given but doesn't resolve to a real brand in THIS store,
 * the result is an empty product list (not "ignore the filter and show
 * everything" — an unresolvable filter should never silently widen the
 * results). `?model=` matches when a product's `models` array CONTAINS
 * this exact value (FAZ 9 — a product can now have more than one model),
 * no slugifying — see products.ts's own comment on that decision.
 *
 * Faz 12 devamı (A) — v2 koyu tema. Bu sayfa bugüne kadar hiç
 * dokunulmamıştı (Faz 7.3'ün homepage/kategoriler/silahini-sec
 * restillerinin dışında kalmıştı) — şimdi o zamanki ProductGrid'in (paylaşımlı, bkz.
 * o dosyanın kendi doc comment'i) koyulaştırılmasıyla tutarlı hale
 * getirildi.
 *
 * Faz 12 devamı (filtre/sıralama + üst görsel + boş durum) — üç ayrı ek:
 * (1) `?sort=` (price_asc/price_desc/newest, varsayılan "newest") ve
 * mevcut `?brand=` birlikte CategoryFilterBar (client component, URL
 * query param bazlı — paylaşılabilir/bookmarklanabilir) üzerinden
 * kontrol ediliyor; marka seçenekleri getPublicBrandsForCategory'nin
 * (STEP 33'ten beri var olan, bugüne kadar hiç bir route'un çağırmadığı
 * altyapı) döndürdüğü "bu kategoride GERÇEKTEN ürünü olan markalar"
 * listesi — bugünkü gerçek katalogda (12 kategoriden 11'i boş, 1'i
 * sadece CANİK markalı 2 ürün) bu liste neredeyse her sayfada 0 ya da 1
 * öğe olacak, bu NORMAL (bkz. bu fazın kendi devir metni). (2)
 * `category.imageUrl` zaten DB'den okunuyordu (getPublicCategories'in
 * kendi SELECT'i), sadece hiç render edilmiyordu — kategoriler.tsx'teki
 * AYNI `unoptimized` next/image deseni (o dosyanın kendi comment'i:
 * imageUrl admin'de serbest metin bir URL, next.config.ts'in
 * remotePatterns'ına uymayabilir) burada da kullanılıyor, uydurma bir
 * fallback YOK (yoksa hiçbir şey render edilmiyor). (3) 0 ürünlü durum
 * artık ProductGrid'in kendi sade "Henüz ürün eklenmemiş." metni yerine,
 * bu sayfaya özel bir CTA'lı karta render ediliyor — aktif bir
 * filtre varsa ("Seçtiğiniz filtrelere uygun ürün bulunamadı" +
 * filtreleri temizle linki), yoksa (kategori gerçekten boşsa, bugün
 * 11/12 kategorinin durumu) "henüz ürün eklenmedi" + Tüm Kategoriler
 * CTA'sı.
 *
 * Vitrin V1 — kartlar ortak ProductCard (gerçek görsel + hover görseli,
 * eşit yükseklik, 2/3/4 sütun). Görseller toListingProducts ile TEK
 * product_images sorgusu ile gelir (Vitrin V4: kalıcı adres, imza yok);
 * ürün başına imza yok. Alt kategori çipleri yalnız aktif ürünü olan
 * kategorileri gösterir (menü/footer/sitemap ile aynı kural).
 */
export default async function StoreCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ storeSlug: string; categorySlug: string }>;
  searchParams: Promise<{ brand?: string; model?: string; sort?: string }>;
}) {
  const { storeSlug, categorySlug } = await params;
  const query = await searchParams;
  const { brand: brandSlug, model, sort } = query;

  const store = await getStoreBySlug(storeSlug);
  if (!store) notFound();

  const category = await getPublicCategoryBySlug(store.id, categorySlug);
  if (!category) {
    // Saglamlik 2 — kayit yoksa eski bir adres olabilir: 308 ile guncel adrese (sorgu parametreleri korunur), degilse 404.
    const target = slugRedirectTarget(categorySlug, await resolveSlugRedirect(store.id, "category", categorySlug));
    if (target) permanentRedirect(`${storeHref(storeSlug, `/kategori/${target}`)}${searchParamsToQuery(query)}`);
    notFound();
  }

  const resolvedBrand = brandSlug ? await getPublicBrandBySlug(store.id, brandSlug) : null;
  const brandFilterUnresolved = Boolean(brandSlug) && !resolvedBrand;
  const effectiveSort: PublicProductSort = sort === "price_asc" || sort === "price_desc" ? sort : "newest";
  const hasActiveFilter = Boolean(brandSlug) || Boolean(model);

  const [subcategories, filledCategoryIds, categoryBrands, shippingSettings, products] = await Promise.all([
    getPublicSubcategories(store.id, category.id),
    getCategoriesWithActiveProducts(store.id),
    getPublicBrandsForCategory(store.id, category.id),
    getShippingFeeSettings(store.id),
    brandFilterUnresolved
      ? Promise.resolve([])
      : getPublicProducts(store.id, {
          categoryId: category.id,
          brandId: resolvedBrand?.id,
          model: model || undefined,
          sort: effectiveSort,
        }),
  ]);
  const visibleSubcategories = filterFilledCategories(subcategories, filledCategoryIds);
  const listingProducts = await toListingProducts(store, products);

  // Faz 37 — BreadcrumbList (Ana Sayfa → Kategoriler → kategori).
  const breadcrumb = breadcrumbJsonLd([
    { name: "Ana Sayfa", url: storePageUrl(storeSlug, "") },
    { name: "Kategoriler", url: storePageUrl(storeSlug, "/kategoriler") },
    { name: category.name, url: storePageUrl(storeSlug, `/kategori/${category.slug}`) },
  ]);
  // Vitrin V4 B.4 — sayfadaki ürünlerin listesi (aynı sıra).
  const itemList = itemListJsonLd({
    name: category.name,
    url: storePageUrl(storeSlug, `/kategori/${category.slug}`),
    items: listingProducts.map((product) => ({ name: product.name, url: storePageUrl(storeSlug, `/urun/${product.slug}`) })),
  });

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <JsonLd data={breadcrumb} />
      {listingProducts.length > 0 ? <JsonLd data={itemList} /> : null}
      <StoreContainer className="py-10">
        {/*
          Tasarım kanvası (Kategori.dc.html) — görsel varsa başlık/açıklama
          artık banner'ın İÇİNDE (fotoğraf + soldan sağa koyulaşan gradyan
          üzerine bindirilmiş metin), görsel yoksa (bugünkü gerçek durum —
          12 kategorinin hiçbirinde image_url dolu değil) eskisi gibi düz,
          banner'sız başlık.
        */}
        {category.imageUrl ? (
          <div className="relative mt-4 flex min-h-[180px] items-end overflow-hidden rounded-[14px] border border-[#292929] p-7 sm:min-h-[220px] sm:p-10">
            <Image src={category.imageUrl} alt={category.name} fill unoptimized sizes="100vw" className="object-cover opacity-55" />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{ background: "linear-gradient(90deg, rgba(10,10,10,0.92) 0%, rgba(10,10,10,0.55) 55%, rgba(10,10,10,0.2) 100%)" }}
            />
            <div className="relative">
              <h1 className={`${storefrontDisplayClasses} text-2xl font-bold tracking-tight text-[#F5F5F5] sm:text-4xl`}>{category.name}</h1>
              {category.description ? (
                <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-[#A3A3A3]">{category.description}</p>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <h1 className={`${storefrontDisplayClasses} text-2xl font-bold tracking-tight text-[#F5F5F5]`}>{category.name}</h1>
            {category.description ? <p className="mt-2 text-sm text-[#A3A3A3]">{category.description}</p> : null}
          </>
        )}

        {visibleSubcategories.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {visibleSubcategories.map((subcategory) => (
              <li key={subcategory.id}>
                <Link
                  href={`${storeBase(storeSlug)}/kategori/${subcategory.slug}`}
                  className="block rounded-full border border-[#292929] bg-[#171717] px-3 py-1.5 text-sm text-[#A3A3A3] transition-colors hover:border-(--store-accent-text) hover:text-[#F5F5F5]"
                >
                  {subcategory.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        <CategoryFilterBar
          storeSlug={storeSlug}
          categorySlug={categorySlug}
          brands={categoryBrands}
          currentSort={effectiveSort}
          currentBrand={brandSlug ?? ""}
          resultCount={products.length}
        />

        {products.length === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-4 rounded-[14px] border border-[#292929] bg-[#171717] px-6 py-12 text-center">
            <p className="text-sm text-[#A3A3A3]">
              {hasActiveFilter
                ? "Seçtiğiniz filtrelere uygun ürün bulunamadı."
                : "Bu kategoride henüz ürün eklenmedi, yakında burada olacak."}
            </p>
            {hasActiveFilter ? (
              <Link
                href={`${storeBase(storeSlug)}/kategori/${categorySlug}`}
                className="text-sm font-medium text-(--store-accent-text) hover:text-(--store-accent-text-hover)"
              >
                Filtreleri Temizle
              </Link>
            ) : (
              <Link
                href={`${storeBase(storeSlug)}/kategoriler`}
                className={`${storefrontDisplayClasses} rounded-full bg-(--store-accent) px-6 py-3 text-sm font-semibold text-(--store-accent-ink) transition-colors hover:bg-(--store-accent-hover)`}
              >
                Tüm Kategorileri Gör
              </Link>
            )}
          </div>
        ) : (
          <ProductCardGrid storeSlug={storeSlug} products={listingProducts} shippingSettings={shippingSettings} prioritizeFirst className="mt-6" />
        )}
      </StoreContainer>
    </div>
  );
}
