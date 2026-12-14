/**
 * Vitrin V4 A.2 — ÜRÜN GALERİSİ SEÇİM KURALI (saf; tests/product-gallery.test.ts).
 *
 * 1. Galeri HER ZAMAN ürünün bütün görsellerini gösterir; seçim galeriyi
 *    asla daraltmaz (eski kural renk seçilince yalnız o rengin fotoğraflarını
 *    bırakıyordu; bağlı görsel yoksa galeri boşalıyordu).
 * 2. Bir değer seçilince ana görsel, o seçime bağlı İLK görsele atlar ve o
 *    küçük resim seçili olur. Öncelik:
 *      a) tam seçimin eşleştiği varyanta (eski `variant_id` bağı) bağlı görsel,
 *      b) yeni seçilen değere (`option_value_id`) bağlı görsel.
 *    Hiçbiri yoksa hiçbir şey değişmez (ör. "Model" seçimi rengin görselini bozmaz).
 * 3. Galeri yalnız ürünün hiç görseli yoksa boştur — seçim bunu değiştiremez.
 */

export interface GalleryImageLike {
  id: string;
  variantId: string | null;
  optionValueId: string | null;
  isPrimary: boolean;
  sortOrder: number;
  url: string | null;
}

/** Birincil önce, sonra sort_order; adresi olmayan görsel galeriye girmez. Seçimden BAĞIMSIZ. */
export function galleryImages<T extends GalleryImageLike>(images: readonly T[]): T[] {
  return images
    .filter((image) => Boolean(image.url))
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder);
}

/**
 * Seçim değişince atlanacak görselin id'si; atlanacak görsel yoksa null
 * (çağıran mevcut görseli korur).
 */
export function imageIdForSelection(
  gallery: readonly GalleryImageLike[],
  selection: { matchedVariantId: string | null; changedOptionValueId: string | null },
): string | null {
  if (selection.matchedVariantId) {
    const byVariant = gallery.find((image) => image.variantId === selection.matchedVariantId);
    if (byVariant) return byVariant.id;
  }
  if (selection.changedOptionValueId) {
    const byValue = gallery.find((image) => image.optionValueId === selection.changedOptionValueId);
    if (byValue) return byValue.id;
  }
  return null;
}

/** Aktif görsel: id galeride varsa o, yoksa ilk görsel; galeri boşsa null. */
export function activeGalleryImage<T extends GalleryImageLike>(gallery: readonly T[], activeId: string | null): T | null {
  return gallery.find((image) => image.id === activeId) ?? gallery[0] ?? null;
}

/** Alt metin (B.5): "<ürün adı>", görsel bir seçeneğe bağlıysa "<ürün adı> – <değer>". */
export function galleryImageAlt(productName: string, image: GalleryImageLike, valueLabelById: ReadonlyMap<string, string>): string {
  const label = image.optionValueId ? valueLabelById.get(image.optionValueId) : undefined;
  return label ? `${productName} – ${label}` : productName;
}
