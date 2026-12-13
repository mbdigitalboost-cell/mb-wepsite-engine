import type { PublicCategory } from "@/lib/commerce/public/categories";

/**
 * Vitrin V2 — ana sayfa "kategori rafları" seçim kuralı (saf; veritabanı yok,
 * test edilebilir). Okuma tarafı: lib/commerce/public/category-shelves.ts.
 *
 * Kurallar:
 *  - Her üst kategori için bir raf, verilen (menü) sırasıyla.
 *  - Sayım = kategorinin kendisine ve tüm alt kategorilerine bağlı AKTİF
 *    ürünlerin birleşimi (aynı ürün iki kez sayılmaz).
 *  - Raf en fazla `limit` ürün gösterir, en yeniden eskiye. Öne çıkanlardaki
 *    ürünler önce dışarıda bırakılır; kategoride yeterince başka ürün yoksa
 *    eksik kalan yer öne çıkan ürünlerle (yine en yeni sırayla) doldurulur.
 *  - Ürünü olmayan kategori için raf üretilmez.
 *  - Alt kategori çipleri yalnız dolu (görünür) alt kategorilerdir.
 */

export interface CategoryLink {
  productId: string;
  categoryId: string;
}

export interface CategoryShelf<P> {
  category: PublicCategory;
  /** Kategori + alt kategorilerindeki aktif ürün sayısı. */
  productCount: number;
  /** Dolu alt kategoriler (çipler), verilen sırayla. */
  subcategories: PublicCategory[];
  products: P[];
}

export function buildCategoryShelves<P extends { id: string }>(input: {
  /** Üst kategoriler, menü sırasıyla (yalnız dolu olanlar). */
  topCategories: readonly PublicCategory[];
  /** Dolu kategorilerin tamamı (üst + alt) — alt kategori çipleri ve torunlar için. */
  visibleCategories: readonly PublicCategory[];
  /** Mağazanın tüm categoryId ↔ productId bağları. */
  links: readonly CategoryLink[];
  /** Aktif ürünler, en yeniden eskiye. */
  newestProducts: readonly P[];
  featuredIds: ReadonlySet<string>;
  limit?: number;
}): CategoryShelf<P>[] {
  const limit = input.limit ?? 4;
  const childrenOf = new Map<string, PublicCategory[]>();
  for (const category of input.visibleCategories) {
    if (category.parentId === null) continue;
    const list = childrenOf.get(category.parentId) ?? [];
    list.push(category);
    childrenOf.set(category.parentId, list);
  }

  const productsByCategory = new Map<string, Set<string>>();
  for (const link of input.links) {
    const set = productsByCategory.get(link.categoryId) ?? new Set<string>();
    set.add(link.productId);
    productsByCategory.set(link.categoryId, set);
  }

  const shelves: CategoryShelf<P>[] = [];
  for (const category of input.topCategories) {
    // Kategori + tüm torunları (döngüye karşı ziyaret kümesiyle).
    const ids = new Set<string>();
    const visited = new Set<string>();
    const stack = [category.id];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (visited.has(current)) continue;
      visited.add(current);
      for (const productId of productsByCategory.get(current) ?? []) ids.add(productId);
      for (const child of childrenOf.get(current) ?? []) stack.push(child.id);
    }

    const inCategory = input.newestProducts.filter((product) => ids.has(product.id));
    if (inCategory.length === 0) continue;

    const others = inCategory.filter((product) => !input.featuredIds.has(product.id));
    const fill = inCategory.filter((product) => input.featuredIds.has(product.id));
    const products = [...others.slice(0, limit), ...fill.slice(0, Math.max(0, limit - others.length))];

    shelves.push({
      category,
      productCount: inCategory.length,
      subcategories: childrenOf.get(category.id) ?? [],
      products,
    });
  }
  return shelves;
}
