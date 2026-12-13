import "server-only";

import { createSupabasePublicClient } from "@/lib/supabase/public";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/commerce/product-image-constants";
import type { PublicProduct } from "./products";

/**
 * Vitrin V1 — liste sayfalarının (kategori, Silahını Seç sonuçları, arama,
 * ana sayfa, Benzer/Çok Satanlar) kart verisi. Ürün sayısından bağımsız
 * olarak SABİT sayıda okuma yapılır, N+1 yok:
 *  - görseller: 1 `product_images` sorgusu + 1 toplu imzalama
 *    (`createSignedUrls`, path dizisi),
 *  - stok: 1 `products` + 1 `product_variants` sorgusu.
 *
 * Yetki deseni getPublicProductImages ile aynı: satırlar ANON istemciyle
 * okunur (product_images_select_public_active RLS'i: ürün aktif, mağaza
 * yayında), imzayı service-role istemci atar — yalnız RLS'ten geçmiş
 * satırların `storage_path`'i imzalanır, dışarıdan gelen bir yol asla.
 */

/** Görsel imzasının ömrü (sn) — ürün sayfasındaki imzayla aynı. */
const LISTING_IMAGE_TTL_SECONDS = 3600;

export interface ListingImages {
  /** Birincil görsel (is_primary, yoksa sort_order'ı en küçük olan); imzalanamadıysa null. */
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
 * Ürün başına en fazla 2 görsel (birincil + hover), tek sorgu ve tek
 * toplu imzalama ile. Bir path'in imzası düşerse yalnız o görsel null olur;
 * sorgu ya da imzalama tümden düşerse her ürün için { null, null } döner
 * (kart ImageOff yer tutucusunu gösterir) — asla throw etmez.
 *
 * Varyanta bağlı görseller de dahil (variant_id fark etmeksizin), çünkü
 * kart seçim yapılmamış ürünü temsil eder; ürün sayfasının kendi galeri
 * kuralı bundan etkilenmez.
 */
export async function getListingImages(storeId: string, productIds: readonly string[]): Promise<Map<string, ListingImages>> {
  const result = new Map<string, ListingImages>();
  const ids = [...new Set(productIds)];
  for (const id of ids) result.set(id, { primary: null, secondary: null });
  if (ids.length === 0) return result;

  const client = createSupabasePublicClient();
  const { data, error } = await client
    .from("product_images")
    .select("product_id, storage_path, is_primary, sort_order")
    .eq("store_id", storeId)
    .in("product_id", ids)
    .order("is_primary", { ascending: false })
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("[commerce/public] getListingImages failed:", error.message);
    return result;
  }

  // Ürün başına ilk iki satır (sorgu zaten is_primary desc, sort_order asc sıralı).
  const pathsByProduct = new Map<string, string[]>();
  for (const row of data ?? []) {
    const list = pathsByProduct.get(row.product_id) ?? [];
    if (list.length < 2) list.push(row.storage_path);
    pathsByProduct.set(row.product_id, list);
  }
  const paths = [...new Set([...pathsByProduct.values()].flat())];
  if (paths.length === 0) return result;

  const admin = createSupabaseAdminClient();
  const { data: signed, error: signError } = await admin.storage.from(PRODUCT_IMAGES_BUCKET).createSignedUrls(paths, LISTING_IMAGE_TTL_SECONDS);
  if (signError) {
    console.error("[commerce/public] getListingImages signing failed:", signError.message);
    return result;
  }

  const urlByPath = new Map<string, string>();
  for (const entry of signed ?? []) {
    if (entry.error || !entry.path || !entry.signedUrl) {
      if (entry.error) console.error("[commerce/public] getListingImages path signing failed:", entry.path, entry.error);
      continue;
    }
    urlByPath.set(entry.path, entry.signedUrl);
  }

  for (const [productId, productPaths] of pathsByProduct) {
    result.set(productId, {
      primary: urlByPath.get(productPaths[0]) ?? null,
      secondary: productPaths[1] ? (urlByPath.get(productPaths[1]) ?? null) : null,
    });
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
export async function toListingProducts(storeId: string, products: readonly PublicProduct[]): Promise<ListingProduct[]> {
  if (products.length === 0) return [];
  const ids = products.map((product) => product.id);
  const [images, stock] = await Promise.all([getListingImages(storeId, ids), getListingStock(storeId, ids)]);
  return products.map((product) => ({
    ...product,
    imageUrl: images.get(product.id)?.primary ?? null,
    secondaryImageUrl: images.get(product.id)?.secondary ?? null,
    inStock: stock.get(product.id) ?? true,
  }));
}
