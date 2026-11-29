import assert from "node:assert/strict";
import { test } from "node:test";
import { searchParamsToQuery, slugRedirectTarget } from "../lib/commerce/public/slug-redirect.ts";

test("slugRedirectTarget: eski adres guncel adrese gider", () => {
  assert.equal(slugRedirectTarget("eski-urun", "yeni-urun"), "yeni-urun");
});

test("slugRedirectTarget: kayit yoksa, bos ya da ayni ise null", () => {
  assert.equal(slugRedirectTarget("eski-urun", null), null);
  assert.equal(slugRedirectTarget("eski-urun", ""), null);
  assert.equal(slugRedirectTarget("eski-urun", "   "), null);
  assert.equal(slugRedirectTarget("ayni", "ayni"), null);
});

test("slugRedirectTarget: duz slug olmayan deger asla yonlendirme olmaz", () => {
  for (const bad of ["a/b", "/yeni", "//evil.test", "https://evil.test", "..", "a?b", "a#b", "a\\b", "a b", "a\tb", "x:y"]) {
    assert.equal(slugRedirectTarget("eski-urun", bad), null, bad);
  }
});

test("searchParamsToQuery: bos ise bos metin", () => {
  assert.equal(searchParamsToQuery({}), "");
  assert.equal(searchParamsToQuery({ a: undefined }), "");
});

test("searchParamsToQuery: string ve dizi degerleri, undefined atlanir, kodlanir", () => {
  assert.equal(searchParamsToQuery({ sort: "price_asc", brand: undefined }), "?sort=price_asc");
  assert.equal(searchParamsToQuery({ renk: ["a", "b"] }), "?renk=a&renk=b");
  assert.equal(searchParamsToQuery({ q: "a b&c" }), "?q=a+b%26c");
});
