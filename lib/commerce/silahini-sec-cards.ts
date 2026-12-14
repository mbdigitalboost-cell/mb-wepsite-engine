/**
 * Silahını Seç kart görselleri — saf (DB'siz) seçim kuralları. Veri
 * lib/commerce/public/brands.ts'te toplu okunur, karar burada verilir;
 * tests/silahini-sec-cards.test.ts doğrular.
 *
 * Ürünler çağıran tarafta vitrin sırasıyla (sort_order) gelir; "ilk ürün"
 * o sıradaki ilk ürün demektir. Görseli olmayan ürün atlanır, sıradakine
 * bakılır.
 */

export interface CardProduct {
  id: string;
  brandId: string | null;
  models: readonly string[] | null;
}

export interface CardModel {
  name: string;
  imageUrl: string | null;
}

export interface ModelCard {
  name: string;
  /** Modele özel görsel (brand_models.image_url) ya da modeli içeren ilk ürünün birincil görseli; ikisi de yoksa null (metin kartı). */
  imageUrl: string | null;
  /** Bu markada bu modeli içeren aktif ürün sayısı. */
  productCount: number;
}

/** Marka başına kapak: o markanın görseli olan ilk ürününün birincil görseli. */
export function pickBrandCovers(
  products: readonly CardProduct[],
  primaryImageByProduct: ReadonlyMap<string, string | null>,
): Map<string, string> {
  const covers = new Map<string, string>();
  for (const product of products) {
    if (!product.brandId || covers.has(product.brandId)) continue;
    const image = primaryImageByProduct.get(product.id);
    if (image) covers.set(product.brandId, image);
  }
  return covers;
}

/**
 * Model kartları. Eşleşme /sonuclar sayfasının süzgeciyle aynıdır: ürünün
 * models listesi model adını birebir içerir. Aktif ürünü olmayan model
 * listelenmez (veri silinmez, yalnız gösterilmez). Sıra brand_models'in
 * kendi sırasıdır.
 */
export function buildModelCards(
  models: readonly CardModel[],
  products: readonly CardProduct[],
  primaryImageByProduct: ReadonlyMap<string, string | null>,
): ModelCard[] {
  const cards: ModelCard[] = [];
  for (const model of models) {
    const matching = products.filter((product) => product.models?.includes(model.name));
    if (matching.length === 0) continue;
    const fallback = matching.map((product) => primaryImageByProduct.get(product.id) ?? null).find((image) => image) ?? null;
    cards.push({ name: model.name, imageUrl: model.imageUrl || fallback, productCount: matching.length });
  }
  return cards;
}
