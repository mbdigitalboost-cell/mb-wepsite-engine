import assert from "node:assert/strict";
import { test } from "node:test";
import { buildModelCards, pickBrandCovers, type CardProduct } from "../lib/commerce/silahini-sec-cards.ts";

/** Silahını Seç kart görselleri — ürünler vitrin sırasıyla gelir. */
const products: CardProduct[] = [
  { id: "p1", brandId: "canik", models: ["TP9 SFX", "TP9 SFX METE"] },
  { id: "p2", brandId: "canik", models: ["MC9"] },
  { id: "p3", brandId: "canik", models: ["TP9 SFX"] },
  { id: "p4", brandId: "sarsilmaz", models: ["SAR9"] },
  { id: "p5", brandId: "sarsilmaz", models: ["SAR9", "SAR9 SC"] },
];
const images = new Map<string, string | null>([
  ["p1", "/gorsel/urun/1/a"],
  ["p2", "/gorsel/urun/2/b"],
  ["p3", "/gorsel/urun/3/c"],
  ["p4", null],
  ["p5", "/gorsel/urun/5/e"],
]);

test("marka kapağı: markanın görseli olan ilk ürünü; görselsiz ürün atlanır", () => {
  const covers = pickBrandCovers(products, images);
  assert.equal(covers.get("canik"), "/gorsel/urun/1/a");
  assert.equal(covers.get("sarsilmaz"), "/gorsel/urun/5/e");
  assert.equal(covers.has("glock"), false);
});

test("model kartı: önce modele özel görsel, yoksa modeli içeren ilk ürünün görseli", () => {
  const cards = buildModelCards(
    [
      { name: "TP9 SFX METE", imageUrl: null },
      { name: "TP9 SFX", imageUrl: "https://cdn.example/tp9.png?v=1" },
      { name: "MC9", imageUrl: null },
    ],
    products,
    images,
  );
  assert.deepEqual(cards, [
    { name: "TP9 SFX METE", imageUrl: "/gorsel/urun/1/a", productCount: 1 },
    { name: "TP9 SFX", imageUrl: "https://cdn.example/tp9.png?v=1", productCount: 2 },
    { name: "MC9", imageUrl: "/gorsel/urun/2/b", productCount: 1 },
  ]);
});

test("aktif ürünü olmayan model (ör. TTI Combat) listelenmez, sıra korunur", () => {
  const cards = buildModelCards(
    [
      { name: "TTI Combat", imageUrl: "https://cdn.example/tti.png" },
      { name: "MC9", imageUrl: null },
    ],
    products,
    images,
  );
  assert.deepEqual(
    cards.map((card) => card.name),
    ["MC9"],
  );
});

test("model eşleşmesi birebir: 'TP9 SF' 'TP9 SFX' ürününe bağlanmaz", () => {
  assert.deepEqual(buildModelCards([{ name: "TP9 SF", imageUrl: null }], products, images), []);
});

test("ilk ürünün görseli yoksa sıradaki ürüne bakılır; hiç görsel yoksa null (metin kartı)", () => {
  const [sar9] = buildModelCards([{ name: "SAR9", imageUrl: null }], products, images);
  assert.equal(sar9.imageUrl, "/gorsel/urun/5/e");
  const [only] = buildModelCards([{ name: "SAR9", imageUrl: null }], [products[3]], images);
  assert.equal(only.imageUrl, null);
  assert.equal(only.productCount, 1);
});
