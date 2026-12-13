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

export function relatedProductsHeading(usedFallback: boolean): string {
  return usedFallback ? "Bunlar da İlginizi Çekebilir" : "Benzer Ürünler";
}
