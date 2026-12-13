import "server-only";

import { createSupabasePublicClient } from "@/lib/supabase/public";
import { getPublicProducts, type PublicProduct } from "@/lib/commerce/public/products";
import { textIncludes, toIlikePattern } from "@/lib/commerce/search-query";

/**
 * Vitrin V1 — /ara?q=… ürün araması. Yalnız aktif ürünler (anon istemci,
 * products_select_public_active RLS'i). Eşleşme: ad, SKU ya da `models`
 * dizisinin herhangi bir elemanı.
 *
 *  - Ad ve SKU: veritabanında ILIKE; kullanıcı girdisi query builder'ın
 *    parametresi olarak gider (filtre sözdizimine gömülmez) ve `%`, `_`, `\`
 *    kaçışlanır (toIlikePattern) — girdi joker olamaz.
 *  - Ad (Türkçe İ/ı için) ve modeller: zaten yüklenen aktif ürün listesinde
 *    yerel, büyük/küçük harf duyarsız "içerir" kontrolü. PostgREST dizi
 *    elemanında alt dize araması sunmuyor; katalog mağaza başına küçük.
 *  - SKU vitrine hiç dönmez (PublicProduct'ta yok); yalnız eşleşen id'ler alınır.
 *
 * Sıra: mağazanın kendi ürün sırası (sort_order). Hata durumunda boş liste.
 */
export async function searchPublicProducts(storeId: string, query: string): Promise<PublicProduct[]> {
  const client = createSupabasePublicClient();
  const pattern = toIlikePattern(query);
  const [products, byName, bySku] = await Promise.all([
    getPublicProducts(storeId),
    client.from("products").select("id").eq("store_id", storeId).ilike("name", pattern),
    client.from("products").select("id").eq("store_id", storeId).ilike("sku", pattern),
  ]);
  if (byName.error) console.error("[commerce/public] searchPublicProducts name failed:", byName.error.message);
  if (bySku.error) console.error("[commerce/public] searchPublicProducts sku failed:", bySku.error.message);

  const matchedIds = new Set<string>([...(byName.data ?? []), ...(bySku.data ?? [])].map((row) => row.id));
  return products.filter(
    (product) => matchedIds.has(product.id) || textIncludes(product.name, query) || (product.models ?? []).some((model) => textIncludes(model, query)),
  );
}
