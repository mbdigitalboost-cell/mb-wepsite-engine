/**
 * Sepet satırı kimliği (saf modül; istemci + testler). Aynı yapılandırma
 * yeniden eklenince adet artar, farklı yapılandırma ayrı satırdır.
 * Migration 0081: desen de kimliğe girer — aynı ürün iki farklı desenle iki
 * ayrı satırdır. Desen yoksa kimlik eskisiyle aynıdır (mevcut sepetler bozulmaz).
 */
export function makeCartLineId(productId: string, variantId: string | null, addonIds: string[], patternId: string | null = null): string {
  const sortedAddonIds = [...addonIds].sort();
  return [productId, variantId ?? "-", ...sortedAddonIds, ...(patternId ? [`desen:${patternId}`] : [])].join("|");
}
