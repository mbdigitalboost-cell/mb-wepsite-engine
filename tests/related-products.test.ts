import assert from "node:assert/strict";
import { test } from "node:test";
import { pickProductPageRecommendations, pickRelatedProducts, relatedProductsHeading } from "../lib/commerce/related-products.ts";

/** Vitrin V1 — Benzer Ürünler yedeği: aynı kategori → aynı marka → çok satanlar → en yeniler. */
const p = (id: string) => ({ id });

test("aynı kategori yeterliyse yedek kullanılmaz", () => {
  const result = pickRelatedProducts("x", [p("x"), p("a"), p("b"), p("c"), p("d"), p("e")], [[p("z")]], 4);
  assert.deepEqual(result.products.map((item) => item.id), ["a", "b", "c", "d"]);
  assert.equal(result.usedFallback, false);
  assert.equal(relatedProductsHeading(result.usedFallback), "Benzer Ürünler");
});

test("az ürünlü kategori sırayla yedeklerle tamamlanır, tekrar ve görüntülenen ürün yok", () => {
  const result = pickRelatedProducts("x", [p("x")], [[p("b1"), p("x")], [p("b1"), p("s1")], [p("n1"), p("n2"), p("n3")]], 4);
  assert.deepEqual(result.products.map((item) => item.id), ["b1", "s1", "n1", "n2"]);
  assert.equal(result.usedFallback, true);
  assert.equal(relatedProductsHeading(result.usedFallback), "Bunlar da İlginizi Çekebilir");
});

test("katalogda başka ürün yoksa boş döner", () => {
  const result = pickRelatedProducts("x", [p("x")], [[p("x")]], 4);
  assert.deepEqual(result.products, []);
  assert.equal(result.usedFallback, false);
});

test("Çok Satanlar 4'ten azsa gizlenir, çok satan ürün Benzer Ürünler'e yedek olarak girebilir", () => {
  const best = [p("x"), p("s1")];
  const result = pickProductPageRecommendations("x", best, [p("x")], [[p("b1")], best, [p("n1"), p("n2"), p("n3")]], 4);
  assert.deepEqual(result.bestSellers, []);
  assert.deepEqual(result.related.map((item) => item.id), ["b1", "s1", "n1", "n2"]);
  assert.equal(result.usedFallback, true);
});

test("gösterilen Çok Satanlar Benzer Ürünler'de tekrar etmez", () => {
  const best = [p("s1"), p("x"), p("s2"), p("s3"), p("s4")];
  const result = pickProductPageRecommendations(
    "x",
    best,
    [p("x"), p("s1"), p("c1")],
    [[p("s2"), p("b1")], best, [p("s3"), p("n1"), p("n2"), p("n3")]],
    4,
  );
  assert.deepEqual(result.bestSellers.map((item) => item.id), ["s1", "s2", "s3", "s4"]);
  assert.deepEqual(result.related.map((item) => item.id), ["c1", "b1", "n1", "n2"]);
  const shown = new Set(result.bestSellers.map((item) => item.id));
  assert.ok(result.related.every((item) => !shown.has(item.id) && item.id !== "x"));
});
