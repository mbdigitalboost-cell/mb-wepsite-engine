import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { GIZLI_LISTINGS } from "../lib/sites/belmonta/gizli-ilanlar.ts";
import { LISTINGS } from "../lib/sites/belmonta/listings.ts";

/** [belmonta] Gizli ilanlar: numara/slug benzersiz, fiyat yok, fotoğraflar herkese açık klasörde DEĞİL. */

test("gizli ve herkese açık ilanlarda portföy no ve slug tekrar etmez", () => {
  const all = [...LISTINGS, ...GIZLI_LISTINGS];
  assert.equal(new Set(all.map((l) => l.portfolioNo)).size, all.length);
  assert.equal(new Set(all.map((l) => l.slug)).size, all.length);
});

test("gizli ilan metinlerinde fiyat yok", () => {
  for (const l of GIZLI_LISTINGS) {
    const text = [l.title, ...l.specs, ...l.description, ...l.features].join(" ");
    assert.doesNotMatch(text, /₺|\bTL\b|€|milyon|euro|fiyat:/i, l.slug);
  }
});

test("gizli fotoğraflar korumalı klasörde var, public altında yok", () => {
  for (const l of GIZLI_LISTINGS) {
    assert.ok(existsSync(`lib/sites/belmonta/gizli-foto/${l.slug}/cover.jpg`), `${l.slug} cover`);
    for (let i = 1; i <= l.galleryCount; i++) {
      assert.ok(existsSync(`lib/sites/belmonta/gizli-foto/${l.slug}/${String(i).padStart(2, "0")}.jpg`), `${l.slug} ${i}`);
    }
    assert.equal(existsSync(`public/sites/belmonta/ilan/${l.slug}`), false);
    assert.equal(existsSync(`public/sites/belmonta/ilan/${l.slug}.jpg`), false);
    assert.ok(l.cover.startsWith("/gizli-portfoy/foto/"));
  }
});

test("herkese açık yeni ilanların fotoğrafları tam", () => {
  for (const l of LISTINGS.filter((x) => Number(x.portfolioNo.slice(4)) >= 33)) {
    assert.ok(existsSync(`public${l.cover}`), l.slug);
    for (let i = 1; i <= l.galleryCount; i++) {
      assert.ok(existsSync(`public/sites/belmonta/ilan/${l.slug}/${String(i).padStart(2, "0")}.jpg`), `${l.slug} ${i}`);
    }
  }
});

test("sitemap adresleri ilanlardan türetilir: yeni ilanlar var, gizli ilan yok, tekrar yok", async () => {
  const { belmontaSitemapPaths } = await import("../lib/sites/belmonta/sitemap-paths.ts");
  const paths = belmontaSitemapPaths();
  assert.equal(new Set(paths).size, paths.length);
  for (const l of LISTINGS) {
    assert.ok(paths.includes(`/ilan/${l.slug}`), l.slug);
    assert.ok(paths.includes(`/en/listing/${l.slug}`), l.slug);
  }
  for (const l of GIZLI_LISTINGS) assert.ok(!paths.some((p) => p.includes(l.slug)), l.slug);
  assert.ok(!paths.some((p) => p.includes("gizli")));
});
