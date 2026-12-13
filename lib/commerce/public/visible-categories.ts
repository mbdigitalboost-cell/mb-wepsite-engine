import "server-only";

import { getPublicCategories, type PublicCategory } from "@/lib/commerce/public/categories";
import { getCategoriesWithActiveProducts } from "@/lib/seo/category-coverage-server";

/**
 * Vitrin V1 — menü, footer, ana sayfa koleksiyon kartları, /kategoriler ve
 * alt kategori çiplerinde gösterilecek kategoriler: yalnız kendisinde ya da
 * alt kategorisinde AKTİF ürünü olanlar (Faz 37'nin sitemap/noindex kuralıyla
 * aynı kaynak: getCategoriesWithActiveProducts). Kategori veritabanında
 * silinmez/pasife alınmaz; ürün eklenince kendiliğinden görünür, doğrudan
 * adresi de çalışmaya devam eder (boş durum + noindex).
 *
 * Kapsam okuması hata verirse (null) hepsi gösterilir — bir okuma hatası
 * yüzünden menü boşalmasın.
 */
export function filterFilledCategories<T extends Pick<PublicCategory, "id">>(categories: readonly T[], filled: Set<string> | null): T[] {
  return filled === null ? [...categories] : categories.filter((category) => filled.has(category.id));
}

/** Mağazanın dolu kategorileri (üst + alt), getPublicCategories sırasıyla. */
export async function getVisiblePublicCategories(storeId: string): Promise<PublicCategory[]> {
  const [categories, filled] = await Promise.all([getPublicCategories(storeId), getCategoriesWithActiveProducts(storeId)]);
  return filterFilledCategories(categories, filled);
}
