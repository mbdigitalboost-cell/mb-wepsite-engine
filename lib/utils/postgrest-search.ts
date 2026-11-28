/**
 * PostgREST arama filtreleri için ortak kaçış yardımcıları (saf).
 *
 * PostgREST `.or()` içinde `,()."` karakterlerini sözdizimi sayar; `ilike`
 * ise `%` ve `_` karakterlerini joker sayar. Ham bir arama terimi bunlardan
 * birini içerirse filtre bozulur ya da (daha kötüsü) kullanıcı aramasını
 * istemeden genişletir. Bu yüzden:
 *  1. `toIlikePattern`: `%`/`_` ters eğik çizgiyle kaçırılır, terim `%…%`
 *     arasına alınır ("içinde geçer" araması).
 *  2. `toSafeOrValue`: desenin tamamı çift tırnağa alınır (PostgREST'in ayrılmış
 *     karakter içeren değerler için kendi kaçış yolu); önce `\` ve `"`
 *     kaçırılır ki tırnaktan çıkılamasın.
 *
 * Kullanım: `query.or(\`name.ilike.${toSafeOrValue(toIlikePattern(term))}\`)`.
 * Ürün listesi ve sipariş araması aynı yardımcıları kullanır (önceden ürün
 * sayfasında yerel kopya olarak duruyordu; davranış aynı).
 */
export function toIlikePattern(term: string): string {
  return `%${term.replace(/[%_]/g, (match) => `\\${match}`)}%`;
}

export function toSafeOrValue(pattern: string): string {
  const escaped = pattern.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}
