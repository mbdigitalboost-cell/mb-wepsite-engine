import assert from "node:assert/strict";
import { test } from "node:test";
import { PRODUCTS_TABS, activeProductsTab, productsPageHref, productsTabHref } from "../components/dashboard/products/products-filters.ts";

/** Admin Yenileme Faz 3 — Ürünler listesinin sekme modeli (saf). */

test("sekmeler: sıra, etiket ve sayaçlı olanlar", () => {
  assert.deepEqual(
    PRODUCTS_TABS.map((t) => [t.key, t.label, t.counted]),
    [
      ["all", "Tümü", false],
      ["active", "Yayında", false],
      ["inactive", "Taslak / pasif", false],
      ["low", "Stokta azalan", true],
      ["out", "Tükendi", true],
      ["incomplete", "Eksik bilgili", true],
    ],
  );
});

test("sekme eşlemesi", () => {
  assert.equal(activeProductsTab({ active: "false" }), "inactive");
  assert.equal(activeProductsTab({ active: "true" }), "active");
  assert.equal(activeProductsTab({ stock: "low", active: "true" }), "low");
  assert.equal(activeProductsTab({ stock: "out" }), "out");
  assert.equal(activeProductsTab({ issues: "1", stock: "out" }), "incomplete");
  assert.equal(activeProductsTab({}), "all");
  // "Stokta" (stock=in) için sekme yok; bozuk değerler de "Tümü".
  assert.equal(activeProductsTab({ stock: "in" }), "all");
  assert.equal(activeProductsTab({ active: "evet", issues: "0" }), "all");
});

test("sekme linki filtreleri korur, sayfa ve banner'ı atar", () => {
  assert.equal(productsTabHref("/p", { q: "kılıf", brandId: "b1", active: "true", page: "2", bulkDeleted: "1" }, "out"), "/p?q=k%C4%B1l%C4%B1f&brandId=b1&stock=out");
  assert.equal(productsTabHref("/p", { stock: "low" }, "all"), "/p");
  assert.equal(productsTabHref("/p", { categoryId: "c1", sort: "price_asc", issues: "1", taslakTemizlendi: "2" }, "inactive"), "/p?categoryId=c1&active=false&sort=price_asc");
  assert.equal(productsTabHref("/p", {}, "incomplete"), "/p?issues=1");
});

test("sayfalama linki bütün filtreleri korur, banner'ı atar, sayfa 1'i yazmaz", () => {
  const sp = { q: "a", active: "false", stock: "in", sort: "name_asc", bulkSkipped: "1", page: "1" };
  assert.equal(productsPageHref("/p", sp, 2), "/p?q=a&active=false&stock=in&sort=name_asc&page=2");
  assert.equal(productsPageHref("/p", sp, 1), "/p?q=a&active=false&stock=in&sort=name_asc");
  assert.equal(productsPageHref("/p", { issues: "1" }, 3), "/p?issues=1&page=3");
});
