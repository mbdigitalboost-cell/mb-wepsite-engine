import "server-only";

import { createSupabasePublicClient } from "@/lib/supabase/public";
import { productImageFileName, productImagePath } from "@/lib/commerce/product-image-path";
import { storeBase } from "@/lib/sites/store-href";
import { getOptionValueLabels, type PublicProduct } from "./products";

/**
 * Vitrin V1 — liste sayfalarının (kategori, Silahını Seç sonuçları, arama,
 * ana sayfa, Benzer/Çok Satanlar) kart verisi. Ürün sayısından bağımsız
 * olarak SABİT sayıda okuma yapılır, N+1 yok:
 *  - görseller: 1 `product_images` sorgusu; adresler Vitrin V4'ten beri
 *    kalıcı mağaza adresi (/gorsel/urun/<id>/<ad>), imzalama YOK,
 *  - stok: 1 `products` + 1 `product_variants` sorgusu.
 *
 * Satırlar ANON istemciyle okunur (product_images_select_public_active
 * RLS'i: ürün aktif, mağaza yayında). Görsel baytlarını kalıcı rota
 * (app/store/[storeSlug]/gorsel/urun/**) aynı kontrolle sunar.
 */

export interface ListingImages {
  /** Birincil görsel (is_primary, yoksa sort_order'ı en küçük olan); görsel yoksa null. */
  primary: string | null;
  /** Masaüstü hover görseli (sıradaki ikinci görsel); yoksa null. */
  secondary: string | null;
}

/** Kartın ihtiyaç duyduğu ürün: PublicProduct + iki görsel + stok durumu. */
export type ListingProduct = PublicProduct & {
  imageUrl: string | null;
  secondaryImageUrl: string | null;
  /** false yalnız gerçekten satılabilir stok yoksa ("Tükendi" rozeti). Okuma hatasında true (yanlış "Tükendi" gösterilmez). */
  inStock: boolean;
};

/**
 * Ürün başına en fazla 2 görsel (birincil + hover), tek sorgu ile; sorgu
 * düşerse her ürün için { null, null } döner (kart ImageOff yer tutucusunu
 * gösterir) — asla throw etmez.
 *
 * Varyanta bağlı görseller de dahil (variant_id fark etmeksizin), çünkü
 * kart seçim yapılmamış ürünü temsil eder; ürün sayfasının kendi galeri
 * kuralı bundan etkilenmez.
 */
export async function getListingImages(
  storeId: string,
  products: ReadonlyArray<Pick<PublicProduct, "id" | "slug">>,
  base: string,
): Promise<Map<string, ListingImages>> {
  const result = new Map<string, ListingImages>();
  const slugById = new Map(products.map((product) => [product.id, product.slug]));
  const ids = [...slugById.keys()];
  for (const id of ids) result.set(id, { primary: null, secondary: null });
  if (ids.length === 0) return result;

  const client = createSupabasePublicClient();
  const { data, error } = await client
    .from("product_images")
    .select("id, product_id, option_value_id, is_primary, sort_order")
    .eq("store_id", storeId)
    .in("product_id", ids)
    .order("is_primary", { ascending: false })
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("[commerce/public] getListingImages failed:", error.message);
    return result;
  }

  // Ürün başına ilk iki satır (sorgu zaten is_primary desc, sort_order asc sıralı).
  type Row = { id: string; option_value_id: string | null };
  const rowsByProduct = new Map<string, Row[]>();
  for (const row of data ?? []) {
    const list = rowsByProduct.get(row.product_id) ?? [];
    if (list.length < 2) list.push(row);
    rowsByProduct.set(row.product_id, list);
  }

  // Adres ürün sayfasındakiyle AYNI (renk eki dahil): tek adres, tek CDN kopyası.
  const labelById = await getOptionValueLabels(storeId, [...rowsByProduct.values()].flat().map((row) => row.option_value_id));
  const pathFor = (productId: string, row: Row | undefined) =>
    row
      ? productImagePath(
          base,
          row.id,
          productImageFileName(slugById.get(productId) ?? "", row.option_value_id ? labelById.get(row.option_value_id) : null),
        )
      : null;
  for (const [productId, rows] of rowsByProduct) {
    result.set(productId, { primary: pathFor(productId, rows[0]), secondary: pathFor(productId, rows[1]) });
  }
  return result;
}

/**
 * Ürün başına "satılabilir stok var mı" — ürün sayfasının JSON-LD'sindeki
 * kuralla aynı: aktif varyantı olan üründe herhangi bir varyantın stoğu > 0;
 * varyantsız üründe stok takibi kapalıysa ya da stok > 0 ise var. İki sorgu,
 * ürün sayısından bağımsız. Okuma hatasında herkes stokta sayılır.
 */
export async function getListingStock(storeId: string, productIds: readonly string[]): Promise<Map<string, boolean>> {
  const ids = [...new Set(productIds)];
  const result = new Map<string, boolean>(ids.map((id) => [id, true]));
  if (ids.length === 0) return result;

  const client = createSupabasePublicClient();
  const [productsResult, variantsResult] = await Promise.all([
    client.from("products").select("id, stock, track_inventory").eq("store_id", storeId).in("id", ids),
    client.from("product_variants").select("product_id, stock").eq("store_id", storeId).in("product_id", ids),
  ]);
  if (productsResult.error || variantsResult.error) {
    console.error("[commerce/public] getListingStock failed:", productsResult.error?.message ?? variantsResult.error?.message);
    return result;
  }

  const variantStock = new Map<string, boolean>();
  for (const row of variantsResult.data ?? []) {
    variantStock.set(row.product_id, (variantStock.get(row.product_id) ?? false) || row.stock > 0);
  }
  for (const row of productsResult.data ?? []) {
    const hasVariants = variantStock.has(row.id);
    result.set(row.id, hasVariants ? variantStock.get(row.id) === true : !row.track_inventory || row.stock > 0);
  }
  return result;
}

/** PublicProduct listesini kart verisine çevirir (görsel + stok okumaları paralel; sıra korunur). */
export async function toListingProducts(
  store: { id: string; slug: string },
  products: readonly PublicProduct[],
): Promise<ListingProduct[]> {
  if (products.length === 0) return [];
  const ids = products.map((product) => product.id);
  const [images, stock] = await Promise.all([getListingImages(store.id, products, storeBase(store.slug)), getListingStock(store.id, ids)]);
  return products.map((product) => ({
    ...product,
    imageUrl: images.get(product.id)?.primary ?? null,
    secondaryImageUrl: images.get(product.id)?.secondary ?? null,
    inStock: stock.get(product.id) ?? true,
  }));
}
