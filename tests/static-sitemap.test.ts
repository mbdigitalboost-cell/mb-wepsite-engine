import test from "node:test";
import assert from "node:assert/strict";
import { buildStaticSitemap } from "../lib/sites/static-sitemap.ts";

/**
 * 2026-12-05 — sayfaları koddan gelen siteler (saas) için sitemap.
 * Ortak üretici hiçbir site adını bilmez; yollar registry'den gelir.
 */

test("yollar canonicalOrigin ile birleşir, kök en yüksek öncelikli", () => {
  const map = buildStaticSitemap("https://ornek.example", ["/", "/uye-ol"]);
  assert.deepEqual(
    map.map((entry) => entry.url),
    ["https://ornek.example/", "https://ornek.example/uye-ol"],
  );
  assert.equal(map[0].priority, 1);
  assert.equal(map[0].changeFrequency, "weekly");
  assert.equal(map[1].priority, 0.8);
  assert.equal(map[1].changeFrequency, "monthly");
});

test("origin sonundaki eğik çizgi çiftlenmez, başta eğik çizgi olmayan yol düzeltilir", () => {
  const map = buildStaticSitemap("https://ornek.example/", ["uye-ol"]);
  assert.deepEqual(map.map((entry) => entry.url), ["https://ornek.example/uye-ol"]);
});

test("boş liste boş sitemap verir", () => {
  assert.deepEqual(buildStaticSitemap("https://ornek.example", []), []);
});
