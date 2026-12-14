import "server-only";

import { parseYouTubeUrl, type YouTubeVideo } from "@/lib/commerce/youtube";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/commerce/product-image-constants";
import { productImageFileName, productImagePath } from "@/lib/commerce/product-image-path";
import type { PublicBrand } from "./brands";
import { displayPriceFor, type DisplayPrice } from "@/lib/commerce/pricing";

/**
 * FAZ 2C-3 — public product/image read model.
 *
 * FIELD CONTRACT (deliberately narrower than the admin `products` row):
 * `sku` and `stock` are NEVER included here. `sku` is an internal
 * inventory identifier with no storefront value and a (small) information-
 * leak risk if scraped. `stock` (the raw count) is deliberately withheld
 * too — showing an exact inventory number is a common e-commerce anti-
 * pattern (competitor scraping, no real customer benefit over a simple
 * "in stock" signal). A derived boolean (`inStock: stock > 0 ||
 * !trackInventory`) could be added later without breaking this contract,
 * but wasn't required by this phase's spec and isn't added speculatively —
 * see FAZ 2C-3 STEP 22's own report for this decision.
 */
export interface PublicProduct {
  id: string;
  storeId: string;
  categoryId: string | null;
  brandId: string | null;
  /**
   * FAZ 2C STEP 33 — resolved brand (id/name/slug only, via
   * lib/commerce/public/brands.ts's PublicBrand — see attachBrandsToProducts
   * below). `null` whenever `brandId` is null OR the brand lookup failed;
   * never throws. Added as a genuinely new field (not a rename/removal of
   * anything `PublicProduct` already had), so existing callers reading only
   * the pre-existing fields are unaffected — backward compatible.
   */
  brand: PublicBrand | null;
  /** FAZ 9 — free-text model attribute(s) (e.g. ["TP9", "TP9 SFx"]), migration 0034_products_models_array.sql (replacing FAZ 2C-4 STEP 23's single-value `model`). `null` when the product has none. */
  models: string[] | null;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  /** Ürünün KENDİ (taban) fiyatı — fiyat hesabı (computeConfiguredPrice) için; vitrinde doğrudan gösterme, `display` kullan. */
  price: number;
  compareAtPrice: number | null;
  /**
   * Faz 34 — vitrinde gösterilecek fiyat (kart, ürün sayfası seçim yapılmadan,
   * paylaşım görseli). Varyantların etkili fiyatlarından (displayPriceFor):
   * kart ile ürün sayfası asla farklı fiyat göstermez.
   */
  display: DisplayPrice;
  isActive: boolean;
  sortOrder: number;
  seoTitle: string | null;
  seoDescription: string | null;
  /** Ürün videosu (migration 0080): YouTube kimliği + Shorts bilgisi; video yoksa ya da kayıt bozuksa null. */
  video: YouTubeVideo | null;
}

/** FAZ 1 (mağaza sepeti/configurator) — a single selectable value within an option group (e.g. "Kırmızı"). */
export interface PublicOptionValue {
  id: string;
  value: string;
  sortOrder: number;
  /** Migration 0081 — bu değer seçilince müşteri mağazanın desen listesinden bir desen seçmek zorunda. */
  requiresPattern: boolean;
}

/** FAZ 1 — an option group (e.g. "Renk") with its nested, ordered values. */
export interface PublicOptionGroup {
  id: string;
  name: string;
  sortOrder: number;
  values: PublicOptionValue[];
}

/**
 * FAZ 1 — a sellable variant, resolved for the storefront configurator.
 * `price`/`compareAtPrice` mirror the DB's own nullable "inherit the
 * parent product's price" contract exactly (migration 0018's own table
 * comment) — resolving that inheritance is the CALLER's job (see
 * lib/commerce/pricing.ts), never done here. `sku`/raw `stock` withheld,
 * same field-contract reasoning as `PublicProduct` — `inStock` is the
 * only inventory signal exposed.
 */
export interface PublicProductVariant {
  id: string;
  name: string;
  price: number | null;
  compareAtPrice: number | null;
  inStock: boolean;
  /**
   * Faz 25 — ham stok adedi (ürün sayfasındaki "Stokta N adet var" satırı
   * için; devir metni açıkça istedi). Anon'un product_variants.stock kolon
   * yetkisi zaten vardı (column_privileges ile doğrulandı) — yeni bir
   * sızıntı yüzeyi açılmıyor, sadece bu sayfada kullanılıyor.
   */
  stock: number;
  /** option_value ids this variant is composed of — always >= 1 (see getPublicProductVariants's own filtering). */
  optionValueIds: string[];
}

/** FAZ 1 — an optional add-on (e.g. "Yan Cep +100"). `priceDelta` is added ON TOP of the active price, never a standalone/absolute price. */
export interface PublicProductAddon {
  id: string;
  name: string;
  priceDelta: number;
  imageUrl: string | null;
  isRequired: boolean;
  inStock: boolean;
}

export interface PublicProductImage {
  id: string;
  productId: string;
  variantId: string | null;
  /** Vitrin V4 A — görselin bağlı olduğu seçenek değeri (ör. Renk: Siyah); null = genel görsel. */
  optionValueId: string | null;
  altText: string | null;
  sortOrder: number;
  isPrimary: boolean;
  /**
   * `permanent` verilmişse kalıcı mağaza adresi (/gorsel/urun/<id>/<ad>, B.1);
   * verilmemişse kısa ömürlü imzalı adres (sunucu içi kullanım: paylaşım
   * görseli, sepet). `storage_path` hiçbir zaman dönmez. İmzalama düşerse null.
   */
  url: string | null;
}

/** Kalıcı adres üretimi için (getPublicProductImages'ın `permanent` seçeneği). */
export interface PermanentImageUrlOptions {
  /** storeBase(storeSlug): "" ya da "/store/<slug>". */
  base: string;
  productSlug: string;
}

const PRODUCT_COLUMNS =
  "id, store_id, category_id, brand_id, models, name, slug, short_description, description, price, compare_at_price, is_active, sort_order, seo_title, seo_description, video_url";

type MappedProduct = Omit<PublicProduct, "brand" | "display">;

function mapProduct(row: {
  id: string;
  store_id: string;
  category_id: string | null;
  brand_id: string | null;
  models: string[] | null;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  is_active: boolean;
  sort_order: number;
  seo_title: string | null;
  seo_description: string | null;
  video_url: string | null;
}): MappedProduct {
  return {
    id: row.id,
    storeId: row.store_id,
    categoryId: row.category_id,
    brandId: row.brand_id,
    models: row.models,
    name: row.name,
    slug: row.slug,
    shortDescription: row.short_description,
    description: row.description,
    price: Number(row.price),
    compareAtPrice: row.compare_at_price === null ? null : Number(row.compare_at_price),
    isActive: row.is_active,
    sortOrder: row.sort_order,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    video: parseYouTubeUrl(row.video_url),
  };
}

/**
 * FAZ 2C STEP 33 — resolves `brandId` -> `brand: {id,name,slug}|null` for
 * a batch of products in exactly ONE extra store-scoped query, regardless
 * of how many products are passed in (never N+1: no per-product query
 * here or anywhere else in this file). Mirrors the exact
 * fetch-once-then-Map-lookup shape getPublicProductImages already uses
 * for signing — no new query pattern introduced. Never throws; a lookup
 * failure just leaves every `brand` as `null` (fail-soft, same contract
 * as the rest of this file).
 */
async function attachBrandsToProducts(products: MappedProduct[], storeId: string): Promise<PublicProduct[]> {
  const withDisplay = await attachDisplayPrices(products, storeId);
  const brandIds = [...new Set(products.map((p) => p.brandId).filter((id): id is string => id !== null))];
  if (brandIds.length === 0) {
    return withDisplay.map((p) => ({ ...p, brand: null }));
  }

  const client = createSupabasePublicClient();
  const { data, error } = await client.from("brands").select("id, name, slug, logo_url").eq("store_id", storeId).in("id", brandIds);

  if (error) {
    console.error("[commerce/public] attachBrandsToProducts failed:", error.message);
    return withDisplay.map((p) => ({ ...p, brand: null }));
  }

  const brandById = new Map((data ?? []).map((b) => [b.id, { id: b.id, name: b.name, slug: b.slug, logoUrl: b.logo_url }]));
  return withDisplay.map((p) => ({ ...p, brand: p.brandId ? (brandById.get(p.brandId) ?? null) : null }));
}

/**
 * Faz 34 — her ürünün vitrin fiyatı (displayPriceFor), TEK store-scoped
 * varyant sorgusuyla (N+1 yok). RLS yalnız aktif varyantları döndürür —
 * ürün sayfasının getPublicProductVariants'ı ile aynı kaynak, dolayısıyla
 * kart ve ürün sayfası aynı fiyatı gösterir. Sorgu hata verirse ürün
 * fiyatına düşer (fail-soft).
 */
async function attachDisplayPrices(products: MappedProduct[], storeId: string): Promise<Array<MappedProduct & { display: DisplayPrice }>> {
  if (products.length === 0) return [];
  const client = createSupabasePublicClient();
  const { data, error } = await client
    .from("product_variants")
    .select("product_id, price, compare_at_price")
    .eq("store_id", storeId)
    .in(
      "product_id",
      products.map((p) => p.id),
    );
  if (error) console.error("[commerce/public] attachDisplayPrices failed:", error.message);
  const byProduct = new Map<string, Array<{ price: number | null; compareAtPrice: number | null }>>();
  for (const row of error ? [] : (data ?? [])) {
    const list = byProduct.get(row.product_id) ?? [];
    list.push({ price: row.price === null ? null : Number(row.price), compareAtPrice: row.compare_at_price === null ? null : Number(row.compare_at_price) });
    byProduct.set(row.product_id, list);
  }
  return products.map((p) => ({ ...p, display: displayPriceFor(p.price, p.compareAtPrice, byProduct.get(p.id) ?? []) }));
}

/**
 * Kategori sayfasının sıralama kontrolü (Faz 12 devamı — kategori
 * filtre/sıralama) — bu üçü dışında bir değer kabul edilmiyor, çağıran
 * taraf (kategori page.tsx) geçersiz/bilinmeyen bir `?sort=` değerini
 * zaten "newest"e düşürüyor, bu yüzden burada ayrıca bir doğrulama/varsayılan
 * mantığı YOK — options.sort verilmemişse (bu fonksiyonun diğer çağıranları,
 * örn. homepage/silahini-sec, hiç sort geçmiyor) eski `sort_order` davranışı
 * değişmeden korunuyor.
 */
export type PublicProductSort = "price_asc" | "price_desc" | "newest";

/**
 * RLS (migration 0017's `products_select_public_active`) already restricts
 * anon rows to `is_active = true` on a publicly-visible store — `categoryId`/
 * `brandId`/`model`/`sort` are additional, optional narrowing/ordering
 * controls for the category grid and brand/model filtering (STEP 33, wired
 * in by Faz 7.2; `sort` added Faz 12 devamı), not a security boundary.
 * `brandId` is a resolved id (callers resolve a `?brand=` slug via
 * getPublicBrandBySlug first, same store-scoped-resolution-before-filtering
 * pattern the category route already uses) — this function never accepts a
 * raw slug itself.
 *
 * FAZ 9 — `model` still means "products whose model LIST includes this
 * value" (the param name/shape callers pass is unchanged), but
 * `products.model` (single text) became `products.models` (text[],
 * migration 0034_products_models_array.sql), so the match is now
 * `.contains("models", [options.model])` — Supabase-js's array-containment
 * operator (`models @> ARRAY[value]` in Postgres), not `.eq`. Still reaches
 * Postgres only through the query builder's own parameterized operator —
 * never string-interpolated into raw SQL — and migration 0034's own GIN
 * index on `models` is what keeps this fast instead of a sequential scan.
 *
 * Faz 12 devamı — `sort` ("price_asc"/"price_desc"/"newest") verilmezse
 * (bu fonksiyonun diğer tüm çağıranları — homepage, silahini-sec/sonuclar —
 * hiç `sort` geçmiyor) eski `sort_order` (admin'in elle belirlediği sıra)
 * davranışı DEĞİŞMEDEN korunuyor; bu sadece kategori sayfasının yeni
 * sıralama kontrolü için eklenen, opt-in bir davranış.
 */
/**
 * Faz 27 — bir kategoriye bağlı TÜM ürün id'leri (product_categories,
 * migration 0043). Ana kategori olsun olmasın: ikinci kategoriye eklenen
 * ürün o kategori sayfasında da görünür. anon RLS
 * (product_categories_select_public_active) yalnız aktif ürünlerin bağlarını
 * döndürür; ürün sorgusunun kendi is_active kapısı ayrıca geçerli.
 */
export async function getPublicProductIdsForCategory(storeId: string, categoryId: string): Promise<string[]> {
  const client = createSupabasePublicClient();
  const { data, error } = await client
    .from("product_categories")
    .select("product_id")
    .eq("store_id", storeId)
    .eq("category_id", categoryId);
  if (error) {
    console.error("[commerce/public] getPublicProductIdsForCategory failed:", error.message);
    return [];
  }
  return [...new Set((data ?? []).map((row) => row.product_id))];
}

export async function getPublicProducts(
  storeId: string,
  options: { categoryId?: string; brandId?: string; model?: string; sort?: PublicProductSort } = {},
): Promise<PublicProduct[]> {
  const client = createSupabasePublicClient();

  let query = client.from("products").select(PRODUCT_COLUMNS).eq("store_id", storeId);
  if (options.categoryId) {
    // Faz 27 — tek category_id yerine çoklu kategori bağları.
    const productIds = await getPublicProductIdsForCategory(storeId, options.categoryId);
    if (productIds.length === 0) return [];
    query = query.in("id", productIds);
  }
  if (options.brandId) {
    query = query.eq("brand_id", options.brandId);
  }
  if (options.model) {
    query = query.contains("models", [options.model]);
  }

  if (options.sort === "price_asc") {
    query = query.order("price", { ascending: true });
  } else if (options.sort === "price_desc") {
    query = query.order("price", { ascending: false });
  } else if (options.sort === "newest") {
    query = query.order("created_at", { ascending: false });
  } else {
    query = query.order("sort_order", { ascending: true });
  }

  const { data, error } = await query;

  if (error) {
    console.error("[commerce/public] getPublicProducts failed:", error.message);
    return [];
  }

  return attachBrandsToProducts((data ?? []).map(mapProduct), storeId);
}

/**
 * Faz 12 devamı — ürün detay sayfasının "Çok Satanlar" bölümü için. Ürün
 * başına GERÇEK toplam satılan adet (order_items.quantity SUM'ı), azalan
 * sırada ilk `limit` ürün. Sahte/tahmini veri YOK — hiç sipariş yoksa (ya
 * da tüm order_items.product_id'leri silinmiş ürünlere aitse) boş dizi
 * döner, çağıran sayfa bu durumda bölümü hiç render etmiyor.
 *
 * order_items'i ADMIN (service-role) client ile okuyor — migration 0029'un
 * kendi kararı gereği bu tabloda hiç anon/public SELECT RLS policy'si yok
 * (sadece store_editor+ authenticated). Burada sızdırılan TEK bilgi ürün
 * başına toplam satış adedi (hiçbir müşteri/sipariş PII'si yok) — herhangi
 * bir e-ticaret sitesinde zaten herkese açık, normal bir "çok satanlar"
 * bilgisi; ayrı bir anon RLS policy eklemek yerine (fazladan bir yetki
 * yüzeyi) var olan admin client deseni (lib/commerce/discounts.ts'in de
 * kullandığı AYNI yol) tercih edildi.
 *
 * Yeni bir "ürünleri id listesine göre çek" fonksiyonu YAZILMADI — var olan
 * getPublicProducts(storeId) (tüm aktif ürünler) çağrılıp satış adedine göre
 * sıralanıp kesiliyor; katalog küçük olduğu için (bugün ~2 test ürünü) bu
 * her zaman tek, ucuz bir sorgu.
 */
export async function getPublicBestSellingProducts(storeId: string, limit: number): Promise<PublicProduct[]> {
  const admin = createSupabaseAdminClient();

  const { data: itemRows, error } = await admin
    .from("order_items")
    .select("product_id, quantity")
    .eq("store_id", storeId)
    .not("product_id", "is", null);

  if (error) {
    console.error("[commerce/public] getPublicBestSellingProducts order_items lookup failed:", error.message);
    return [];
  }

  const soldQuantityByProductId = new Map<string, number>();
  for (const row of itemRows ?? []) {
    if (!row.product_id) continue;
    soldQuantityByProductId.set(row.product_id, (soldQuantityByProductId.get(row.product_id) ?? 0) + row.quantity);
  }
  if (soldQuantityByProductId.size === 0) return [];

  const allProducts = await getPublicProducts(storeId);

  return allProducts
    .filter((product) => soldQuantityByProductId.has(product.id))
    .sort((a, b) => (soldQuantityByProductId.get(b.id) ?? 0) - (soldQuantityByProductId.get(a.id) ?? 0))
    .slice(0, limit);
}

export async function getPublicProductBySlug(storeId: string, productSlug: string): Promise<PublicProduct | null> {
  const client = createSupabasePublicClient();

  const { data, error } = await client
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("store_id", storeId)
    .eq("slug", productSlug)
    .maybeSingle();

  if (error) {
    console.error("[commerce/public] getPublicProductBySlug failed:", error.message);
    return null;
  }

  if (!data) return null;
  const [withBrand] = await attachBrandsToProducts([mapProduct(data)], storeId);
  return withBrand;
}

/**
 * Faz 25 — YALNIZCA ürün detay sayfası için envanter/teknik bilgi.
 * PublicProduct'ın dar alan sözleşmesi (liste/kart kullanımında sku/stock
 * yok) DEĞİŞMEDİ; bu ayrı okuma sadece /urun/[slug] sayfasındaki "Stokta N
 * adet var" satırı ve "Teknik Bilgi" paneli (stok kodu, barkod) için.
 * anon'un bu kolonlara SELECT yetkisi zaten var (column_privileges ile
 * doğrulandı); RLS (products_select_public_active) görünürlüğü yine kapıda.
 */
export interface PublicProductInventory {
  stock: number;
  trackInventory: boolean;
  sku: string | null;
  barcode: string | null;
}

export async function getPublicProductInventory(storeId: string, productId: string): Promise<PublicProductInventory | null> {
  const client = createSupabasePublicClient();
  const { data, error } = await client
    .from("products")
    .select("stock, track_inventory, sku, barcode")
    .eq("store_id", storeId)
    .eq("id", productId)
    .maybeSingle();
  if (error) {
    console.error("[commerce/public] getPublicProductInventory failed:", error.message);
    return null;
  }
  if (!data) return null;
  return { stock: data.stock, trackInventory: data.track_inventory, sku: data.sku, barcode: data.barcode };
}

/**
 * Reads image rows through the ANON client first (so `product_images`'s
 * own `product_images_select_public_active` RLS — migration 0019, parent
 * product must be `is_active`, store must be publicly visible — is the
 * real visibility gate, same as every other public read model here).
 *
 * Signing itself then goes through `createSupabaseAdminClient()`
 * (service-role) because the `product-images` Storage bucket has NO anon
 * `storage.objects` SELECT policy today (migration 0020 only grants
 * `authenticated` + `is_store_member`) — see migration 0024's own header
 * comment for why this phase deliberately does NOT add one. This is NOT a
 * visibility bypass: by the time a row reaches this function, the anon
 * RLS query above has already proven it's a publicly-visible row: the
 * admin client here only performs the last-mile signing operation on a
 * `storage_path` that came from an already-authorized row, never signs an
 * arbitrary caller-supplied path.
 */
export async function getPublicProductImages(
  storeId: string,
  productId: string,
  permanent?: PermanentImageUrlOptions,
): Promise<PublicProductImage[]> {
  const client = createSupabasePublicClient();

  const { data, error } = await client
    .from("product_images")
    .select("id, product_id, variant_id, option_value_id, storage_path, alt_text, sort_order, is_primary")
    .eq("store_id", storeId)
    .eq("product_id", productId)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("[commerce/public] getPublicProductImages failed:", error.message);
    return [];
  }

  const rows = data ?? [];
  if (rows.length === 0) return [];

  // Vitrin V4 B.1 — kalıcı adres: imzalama YOK; dosya adına seçenek değeri (renk) eklenir.
  if (permanent) {
    const labelById = await getOptionValueLabels(storeId, rows.map((row) => row.option_value_id));
    return rows.map((row) => ({
      id: row.id,
      productId: row.product_id,
      variantId: row.variant_id,
      optionValueId: row.option_value_id,
      altText: row.alt_text,
      sortOrder: row.sort_order,
      isPrimary: row.is_primary,
      url: productImagePath(
        permanent.base,
        row.id,
        productImageFileName(permanent.productSlug, row.option_value_id ? labelById.get(row.option_value_id) : null),
      ),
    }));
  }

  const admin = createSupabaseAdminClient();

  return Promise.all(
    rows.map(async (row) => {
      const { data: signed, error: signError } = await admin.storage
        .from(PRODUCT_IMAGES_BUCKET)
        .createSignedUrl(row.storage_path, 3600);

      if (signError) {
        console.error("[commerce/public] getPublicProductImages signing failed:", row.id, signError.message);
      }

      return {
        id: row.id,
        productId: row.product_id,
        variantId: row.variant_id,
        optionValueId: row.option_value_id,
        altText: row.alt_text,
        sortOrder: row.sort_order,
        isPrimary: row.is_primary,
        url: signed?.signedUrl ?? null,
      };
    }),
  );
}

/**
 * Vitrin V4 — görsellerin bağlı olduğu seçenek değerlerinin adları (dosya
 * adı ve alt metin için). Tek sorgu; okunamazsa boş harita (adres yine
 * üretilir, yalnız renk eki düşer).
 */
export async function getOptionValueLabels(storeId: string, ids: ReadonlyArray<string | null>): Promise<Map<string, string>> {
  const valueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const labelById = new Map<string, string>();
  if (valueIds.length === 0) return labelById;
  const { data, error } = await createSupabasePublicClient()
    .from("option_values")
    .select("id, value")
    .eq("store_id", storeId)
    .in("id", valueIds);
  if (error) console.error("[commerce/public] getOptionValueLabels failed:", error.message);
  for (const value of data ?? []) labelById.set(value.id, value.value);
  return labelById;
}

/**
 * Vitrin V4 B.1 — kalıcı görsel rotasının okuması. Görsel satırı ANON
 * istemciyle okunur (RLS: ürün aktif, mağaza yayında) VE mağaza filtresi
 * taşır; yalnız o satırın `storage_path`'i service-role ile indirilir.
 * Başka mağazanın ya da pasif ürünün görseli → null (rota 404).
 */
export async function readPublicProductImage(
  storeId: string,
  imageId: string,
): Promise<{ body: ArrayBuffer; contentType: string } | null> {
  const client = createSupabasePublicClient();
  const { data: row, error } = await client
    .from("product_images")
    .select("id, product_id, storage_path")
    .eq("store_id", storeId)
    .eq("id", imageId)
    .maybeSingle();
  if (error || !row) return null;

  // RLS'e ek olarak açık kontrol: ürün bu mağazanın ve yayında.
  const { data: product } = await client
    .from("products")
    .select("id")
    .eq("store_id", storeId)
    .eq("id", row.product_id)
    .eq("is_active", true)
    .maybeSingle();
  if (!product) return null;

  const admin = createSupabaseAdminClient();
  const { data: blob, error: downloadError } = await admin.storage.from(PRODUCT_IMAGES_BUCKET).download(row.storage_path);
  if (downloadError || !blob) {
    console.error("[commerce/public] readPublicProductImage download failed:", imageId, downloadError?.message);
    return null;
  }
  const contentType = blob.type && blob.type.startsWith("image/") ? blob.type : "application/octet-stream";
  return { body: await blob.arrayBuffer(), contentType };
}

/**
 * FAZ 1 (mağaza sepeti/configurator) — this product's option groups +
 * nested values, for the storefront configurator. RLS
 * (`option_groups_select_public_active`/`option_values_select_public_active`,
 * migration 0024, live in production) is the real visibility gate — both
 * already require the parent product to be `is_active` and the store to
 * be publicly visible, so no extra filter is added here.
 *
 * Two queries total, never N+1: option_values is fetched ONCE for every
 * group id in a single `.in()` call, then nested via a Map lookup — same
 * fetch-once-then-Map-lookup shape as attachBrandsToProducts above.
 */
export async function getPublicProductOptions(storeId: string, productId: string): Promise<PublicOptionGroup[]> {
  const client = createSupabasePublicClient();

  const { data: groups, error: groupsError } = await client
    .from("option_groups")
    .select("id, name, sort_order")
    .eq("store_id", storeId)
    .eq("product_id", productId)
    .order("sort_order", { ascending: true });

  if (groupsError) {
    console.error("[commerce/public] getPublicProductOptions failed (groups):", groupsError.message);
    return [];
  }
  if (!groups || groups.length === 0) return [];

  const groupIds = groups.map((g) => g.id);
  const { data: values, error: valuesError } = await client
    .from("option_values")
    .select("id, option_group_id, value, sort_order, requires_pattern")
    .eq("store_id", storeId)
    .in("option_group_id", groupIds)
    .order("sort_order", { ascending: true });

  if (valuesError) {
    console.error("[commerce/public] getPublicProductOptions failed (values):", valuesError.message);
    // Groups without any values are useless to the configurator (nothing
    // to select) — same fail-soft posture as the rest of this file, but
    // returning an empty array here (not `groups` with empty `values`)
    // avoids the configurator rendering an unselectable empty group.
    return [];
  }

  const valuesByGroupId = new Map<string, PublicOptionValue[]>();
  for (const v of values ?? []) {
    const list = valuesByGroupId.get(v.option_group_id) ?? [];
    list.push({ id: v.id, value: v.value, sortOrder: v.sort_order, requiresPattern: v.requires_pattern === true });
    valuesByGroupId.set(v.option_group_id, list);
  }

  return groups.map((g) => ({
    id: g.id,
    name: g.name,
    sortOrder: g.sort_order,
    values: valuesByGroupId.get(g.id) ?? [],
  }));
}

/**
 * FAZ 1 — this product's sellable variants, resolved for the storefront
 * configurator. RLS (`product_variants_select_public_active`, migration
 * 0018) already requires the variant's OWN `is_active` AND the parent
 * product's `is_active` — no extra filter added here, same as every other
 * function in this file.
 *
 * DELIBERATE FILTER — a variant with ZERO option_value links (e.g. a row
 * created via createProductVariantAction but never assigned any option
 * values through setVariantOptionValuesAction — a real state, confirmed
 * against Taktikalp46's own test data) has no way to be selected through
 * the option-group UI at all, so it's dropped here rather than reaching
 * the configurator as an unreachable, confusing entry. See variants-tab.tsx
 * for the matching admin-side warning that flags this same state.
 *
 * Two queries total: variant_option_values fetched ONCE for every variant
 * id in a single `.in()` call, then grouped via a Map — same shape as
 * getPublicProductOptions above.
 */
export async function getPublicProductVariants(storeId: string, productId: string): Promise<PublicProductVariant[]> {
  const client = createSupabasePublicClient();

  const { data: variants, error: variantsError } = await client
    .from("product_variants")
    .select("id, name, price, compare_at_price, stock, sort_order")
    .eq("store_id", storeId)
    .eq("product_id", productId)
    .order("sort_order", { ascending: true });

  if (variantsError) {
    console.error("[commerce/public] getPublicProductVariants failed (variants):", variantsError.message);
    return [];
  }
  if (!variants || variants.length === 0) return [];

  const variantIds = variants.map((v) => v.id);
  const { data: links, error: linksError } = await client
    .from("variant_option_values")
    .select("variant_id, option_value_id")
    .eq("store_id", storeId)
    .in("variant_id", variantIds);

  if (linksError) {
    console.error("[commerce/public] getPublicProductVariants failed (links):", linksError.message);
    return [];
  }

  const optionValueIdsByVariant = new Map<string, string[]>();
  for (const link of links ?? []) {
    const list = optionValueIdsByVariant.get(link.variant_id) ?? [];
    list.push(link.option_value_id);
    optionValueIdsByVariant.set(link.variant_id, list);
  }

  return variants
    .map((v) => ({
      id: v.id,
      name: v.name,
      price: v.price === null ? null : Number(v.price),
      compareAtPrice: v.compare_at_price === null ? null : Number(v.compare_at_price),
      inStock: v.stock > 0,
      stock: v.stock,
      optionValueIds: optionValueIdsByVariant.get(v.id) ?? [],
    }))
    .filter((v) => v.optionValueIds.length > 0);
}

/**
 * FAZ 1 — this product's optional add-ons. RLS
 * (`product_addons_select_public_active`, migration 0022) already
 * requires `is_active` on both the add-on and the parent product — no
 * extra filter added here.
 *
 * `inStock`: unlike product_variants (no track_inventory column at all —
 * stock is always tracked there), product_addons DOES have its own
 * `track_inventory` flag (migration 0022) — when it's false, `stock` is
 * irrelevant/may be null, so the add-on is always treated as in stock.
 */
export async function getPublicProductAddons(storeId: string, productId: string): Promise<PublicProductAddon[]> {
  const client = createSupabasePublicClient();

  const { data, error } = await client
    .from("product_addons")
    .select("id, name, price_delta, stock, track_inventory, image_url, is_required")
    .eq("store_id", storeId)
    .eq("product_id", productId)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("[commerce/public] getPublicProductAddons failed:", error.message);
    return [];
  }

  return (data ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    priceDelta: Number(a.price_delta),
    imageUrl: a.image_url,
    isRequired: a.is_required,
    inStock: !a.track_inventory || (a.stock !== null && a.stock > 0),
  }));
}
