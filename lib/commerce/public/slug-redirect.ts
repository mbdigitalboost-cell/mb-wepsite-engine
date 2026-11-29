/**
 * Saglamlik 2 - eski urun/kategori adresi icin saf karar yardimcilari.
 * SAF modul: Supabase / server-only yok (node --test ile yuklenebilir).
 */

/** Duz bir slug: yol ayiraci, sorgu, parca, bosluk ya da sema (":") icermez. */
const UNSAFE_SLUG = /[/\\?#\s:]/;

/**
 * `null` -> 404 kalir; metin -> bu slug'a 308.
 * Cozulen deger bos, istenenle ayni ya da duz slug degilse (acik yonlendirme /
 * yol kacisi riski) null doner.
 */
export function slugRedirectTarget(requested: string, resolved: string | null): string | null {
  if (resolved === null) return null;
  if (resolved.trim() === "") return null;
  if (resolved === requested) return null;
  if (UNSAFE_SLUG.test(resolved) || resolved === "." || resolved === ".." || resolved.includes("..")) return null;
  return resolved;
}

/** searchParams nesnesini "?a=1&b=2" metnine cevirir (bos ise ""). undefined atlanir, diziler tekrarlanir. */
export function searchParamsToQuery(params: Record<string, string | string[] | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) search.append(key, item);
  }
  const text = search.toString();
  return text === "" ? "" : `?${text}`;
}
