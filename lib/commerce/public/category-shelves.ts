import "server-only";

import { createSupabasePublicClient } from "@/lib/supabase/public";
import type { CategoryLink } from "@/lib/commerce/public/category-shelves-rules";

/**
 * Vitrin V2 — mağazanın TÜM ürün ↔ kategori bağları, TEK sorguyla (ana sayfa
 * kategori rafları için; kategori başına ayrı sorgu yok). anon RLS yalnız
 * aktif ürünlerin bağlarını döndürür; seçim kuralı ayrıca aktif ürün listesiyle
 * kesiştirir (category-shelves-rules.ts).
 */
export async function getStoreCategoryLinks(storeId: string): Promise<CategoryLink[]> {
  const client = createSupabasePublicClient();
  const { data, error } = await client.from("product_categories").select("product_id, category_id").eq("store_id", storeId);
  if (error) {
    console.error("[commerce/public] getStoreCategoryLinks failed:", error.message);
    return [];
  }
  return (data ?? []).map((row) => ({ productId: row.product_id, categoryId: row.category_id }));
}
