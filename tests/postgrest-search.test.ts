import assert from "node:assert/strict";
import { test } from "node:test";
import { toIlikePattern, toSafeOrValue } from "../lib/utils/postgrest-search.ts";

/** Ortak arama kaçışı — ürün listesi ve sipariş araması aynı yardımcıları kullanır. */

test("ilike kaçışı", () => {
  assert.equal(toIlikePattern("50%_x"), "%50\\%\\_x%");
  assert.equal(toIlikePattern("kılıf"), "%kılıf%");
});

test("or değeri tırnaklı", () => {
  assert.equal(toSafeOrValue('%a,"b"(c)%'), '"%a,\\"b\\"(c)%"');
  assert.equal(toSafeOrValue("%a\\b%"), '"%a\\\\b%"');
});

test("özel karakterli terim filtreyi bozmaz ve aramayı genişletmez", () => {
  // Tek başına % ya da _ "her şeyi getir" olmaz: joker değil, düz karakter aranır.
  assert.equal(toSafeOrValue(toIlikePattern("%")), '"%\\\\%%"');
  assert.equal(toSafeOrValue(toIlikePattern("_")), '"%\\\\_%"');
  // Virgül, parantez ve nokta tırnak içinde kalır; yeni bir .or() koşulu açamaz.
  const value = toSafeOrValue(toIlikePattern('x),status.eq.cancelled,name.ilike.("'));
  assert.ok(value.startsWith('"') && value.endsWith('"'));
  assert.equal(value.slice(1, -1).replace(/\\"/g, "").includes('"'), false);
});
