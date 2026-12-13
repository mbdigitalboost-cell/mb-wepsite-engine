import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCategoryShelves } from "../lib/commerce/public/category-shelves-rules.ts";

/** Vitrin V2 — ana sayfa kategori rafları seçim kuralı. */

function cat(id: string, parentId: string | null = null) {
  return { id, storeId: "s", parentId, name: id.toUpperCase(), slug: id, description: null, imageUrl: null, sortOrder: 0, seoTitle: null, seoDescription: null };
}

const silah = cat("silah");
const bicak = cat("bicak");
const bos = cat("bos");
const alcak = cat("alcak", "silah");
const ic = cat("ic", "silah");

// En yeniden eskiye p1..p8.
const newest = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"].map((id) => ({ id }));

test("raf: kategori + alt kategori birleşimi sayılır, tekrar sayılmaz, menü sırası korunur", () => {
  const shelves = buildCategoryShelves({
    topCategories: [silah, bicak, bos],
    visibleCategories: [silah, bicak, alcak, ic],
    links: [
      { productId: "p1", categoryId: "silah" },
      { productId: "p1", categoryId: "alcak" },
      { productId: "p2", categoryId: "alcak" },
      { productId: "p3", categoryId: "ic" },
      { productId: "p8", categoryId: "bicak" },
      { productId: "pasif", categoryId: "bicak" },
    ],
    newestProducts: newest,
    featuredIds: new Set(),
  });
  assert.deepEqual(
    shelves.map((s) => [s.category.id, s.productCount]),
    [
      ["silah", 3],
      ["bicak", 1],
    ],
  );
  assert.deepEqual(shelves[0].subcategories.map((c) => c.id), ["alcak", "ic"]);
  assert.deepEqual(shelves[0].products.map((p) => p.id), ["p1", "p2", "p3"]);
  assert.deepEqual(shelves[1].subcategories, []);
});

test("raf: en fazla 4 ürün, en yeni önce; yeterince başka ürün varsa öne çıkanlar dışarıda", () => {
  const shelves = buildCategoryShelves({
    topCategories: [silah],
    visibleCategories: [silah],
    links: newest.map((p) => ({ productId: p.id, categoryId: "silah" })),
    newestProducts: newest,
    featuredIds: new Set(["p1", "p3"]),
  });
  assert.deepEqual(shelves[0].products.map((p) => p.id), ["p2", "p4", "p5", "p6"]);
  assert.equal(shelves[0].productCount, 8);
});

test("raf: başka ürün yetmezse eksik yer öne çıkanlarla doldurulur", () => {
  const shelves = buildCategoryShelves({
    topCategories: [silah],
    visibleCategories: [silah],
    links: ["p1", "p2", "p3", "p5", "p7"].map((id) => ({ productId: id, categoryId: "silah" })),
    newestProducts: newest,
    featuredIds: new Set(["p1", "p2", "p3"]),
  });
  assert.deepEqual(shelves[0].products.map((p) => p.id), ["p5", "p7", "p1", "p2"]);
});
