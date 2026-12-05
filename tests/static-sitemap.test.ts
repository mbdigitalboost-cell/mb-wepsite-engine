import test from "node:test";
import assert from "node:assert/strict";
import { buildStaticSitemap } from "../lib/sites/static-sitemap.ts";
import { SITES } from "../lib/sites/registry.ts";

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

test("registry: staticSitemapPaths tanımlı her site için yollar '/' ile başlar ve benzersizdir", () => {
  for (const site of SITES) {
    const paths = site.staticSitemapPaths;
    if (!paths) continue;
    for (const path of paths) {
      assert.ok(path.startsWith("/"), `${site.key}: "${path}" '/' ile başlamalı`);
    }
    assert.equal(new Set(paths).size, paths.length, `${site.key}: yineleyen yol var`);
  }
});

test("registry: aramaya kapalı olması gereken yollar sitemap'e girmemiş", () => {
  // robots.ts saas'ta /panel ve /api'yi kapatır; giriş ve şifre sayfaları ise
  // noindex. Hiçbiri sitemap'te listelenmemeli — aksi hâlde Google'a
  // "indeksle" deyip sayfada "indeksleme" demiş oluruz.
  const kapali = ["/panel", "/api", "/giris", "/sifremi-unuttum", "/sifre-yenile"];
  for (const site of SITES) {
    for (const path of site.staticSitemapPaths ?? []) {
      for (const yasak of kapali) {
        assert.ok(
          path !== yasak && !path.startsWith(`${yasak}/`),
          `${site.key}: "${path}" aramaya kapalı olmalı, sitemap'te olmamalı`,
        );
      }
    }
  }
});
