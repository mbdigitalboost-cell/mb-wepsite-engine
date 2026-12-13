import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeSearchQuery, textIncludes, toIlikePattern } from "../lib/commerce/search-query.ts";

/** Vitrin V1 — /ara: kullanıcı girdisi kaçışlı, en az 2 karakter. */

test("normalizeSearchQuery kısa/boş aramayı reddeder, boşlukları ve * jokerini temizler", () => {
  assert.equal(normalizeSearchQuery(undefined), null);
  assert.equal(normalizeSearchQuery(" t "), null);
  assert.equal(normalizeSearchQuery("  tp9   sf "), "tp9 sf");
  assert.equal(normalizeSearchQuery(["sar9", "x"]), "sar9");
  assert.equal(normalizeSearchQuery("**"), null);
  assert.equal(normalizeSearchQuery("a".repeat(200))?.length, 80);
});

test("toIlikePattern % _ ve ters bölüyü kaçışlar", () => {
  assert.equal(toIlikePattern("tp9"), "%tp9%");
  assert.equal(toIlikePattern("50%_a\\b"), "%50\\%\\_a\\\\b%");
});

test("textIncludes Türkçe harflerde büyük/küçük duyarsız", () => {
  assert.ok(textIncludes("SİLAH KILIFI", "silah kılıfı"));
  assert.ok(textIncludes("Canik TP9 SFx", "tp9"));
  assert.ok(!textIncludes(null, "tp9"));
  assert.ok(!textIncludes("Glock 19", "sar9"));
});
