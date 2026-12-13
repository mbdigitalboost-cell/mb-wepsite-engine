/**
 * Vitrin V1 — ürün sayfasının "Benzer Ürünler" listesi (saf; testler:
 * tests/related-products.test.ts). Önce aynı kategori; `limit`'e ulaşmazsa
 * sırayla yedek kaynaklarla tamamlanır (çağıran sayfada: aynı marka →
 * Çok Satanlar → en yeni aktif ürünler). Görüntülenen ürün ve tekrarlar
 * hariç. `usedFallback` başlığı belirler: aynı kategori yetiyorsa
 * "Benzer Ürünler", yedekle dolduysa "Bunlar da İlginizi Çekebilir".
 */
export function pickRelatedProducts<T extends { id: string }>(
  currentProductId: string,
  sameCategory: readonly T[],
  fallbacks: ReadonlyArray<readonly T[]>,
  limit: number,
): { products: T[]; usedFallback: boolean } {
  const seen = new Set<string>([currentProductId]);
  const products: T[] = [];
  const take = (list: readonly T[]) => {
    for (const item of list) {
      if (products.length >= limit) return;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      products.push(item);
    }
  };
  take(sameCategory);
  const fromCategory = products.length;
  for (const list of fallbacks) take(list);
  return { products, usedFallback: products.length > fromCategory };
}

/**
 * Ürün sayfasındaki iki öneri bölümü birlikte seçilir (saf):
 * - "Çok Satanlar" yalnız görüntülenen ürün hariç tam `limit` ürün varsa
 *   gösterilir; azsa bölüm hiç çıkmaz (boş liste).
 * - Gösterilen çok satanlar "Benzer Ürünler"de tekrar etmez. Bölüm gizliyse
 *   çok satanlar Benzer Ürünler'in yedek kaynağı olarak kalır.
 */
export function pickProductPageRecommendations<T extends { id: string }>(
  currentProductId: string,
  bestSellers: readonly T[],
  sameCategory: readonly T[],
  fallbacks: ReadonlyArray<readonly T[]>,
  limit: number,
): { bestSellers: T[]; related: T[]; usedFallback: boolean } {
  const candidates = bestSellers.filter((item) => item.id !== currentProductId).slice(0, limit);
  const shownBestSellers = candidates.length >= limit ? candidates : [];
  const shownIds = new Set(shownBestSellers.map((item) => item.id));
  const withoutShown = (list: readonly T[]) => list.filter((item) => !shownIds.has(item.id));
  const related = pickRelatedProducts(
    currentProductId,
    withoutShown(sameCategory),
    fallbacks.map(withoutShown),
    limit,
  );
  return { bestSellers: shownBestSellers, related: related.products, usedFallback: related.usedFallback };
}

export function relatedProductsHeading(usedFallback: boolean): string {
  return usedFallback ? "Bunlar da İlginizi Çekebilir" : "Benzer Ürünler";
}
