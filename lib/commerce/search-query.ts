/**
 * Vitrin V1 — mağaza içi ürün araması (/ara) için saf yardımcılar
 * (testler: tests/search-query.test.ts). Sunucu tarafı:
 * lib/commerce/public/search.ts.
 */

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 80;

/**
 * Ham `?q=` değerini temizler: dizi gelirse ilki, boşluklar sadeleşir, uzunluk
 * kırpılır. PostgREST like değerinde `*` joker sayıldığı için çıkarılır.
 * En az SEARCH_MIN_LENGTH karakter yoksa null (arama yapılmaz).
 */
export function normalizeSearchQuery(raw: string | string[] | undefined): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\*/g, " ").replace(/\s+/g, " ").trim().slice(0, SEARCH_MAX_LENGTH).trim();
  return cleaned.length >= SEARCH_MIN_LENGTH ? cleaned : null;
}

/** ILIKE kalıbı: `\`, `%` ve `_` kaçışlanır (kullanıcı girdisi joker olamaz), iki yanına `%` eklenir. */
export function toIlikePattern(query: string): string {
  return `%${query.replace(/[\\%_]/g, "\\$&")}%`;
}

/** Türkçe büyük/küçük harf duyarsız "içeriyor mu" (İ/ı dahil). */
export function textIncludes(haystack: string | null | undefined, query: string): boolean {
  if (!haystack) return false;
  return haystack.toLocaleLowerCase("tr-TR").includes(query.toLocaleLowerCase("tr-TR"));
}
