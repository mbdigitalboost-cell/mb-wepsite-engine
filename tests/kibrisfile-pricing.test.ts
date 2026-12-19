import assert from "node:assert/strict";
import { test } from "node:test";
import { areaFrom, DEFAULT_PRICES, estimate, formatUsd, type PriceRow } from "../lib/sites/kibrisfile/pricing.ts";
import { SERVICES } from "../lib/sites/kibrisfile/services.ts";
import { kibrisfileSitemapPaths } from "../lib/sites/kibrisfile/sitemap-paths.ts";

/** [kibrisfile] m² fiyat hesabı (saf) ve hizmet listesiyle fiyat satırlarının eşleşmesi. */
const row: PriceRow = { slug: "x", pricePerM2: 12, minimumTotal: 100, active: true };

test("alan: en × boy, 2 basamak; geçersiz ölçü 0", () => {
  assert.equal(areaFrom(4, 2.5), 10);
  assert.equal(areaFrom(3.33, 2.1), 6.99);
  assert.equal(areaFrom(0, 3), 0);
  assert.equal(areaFrom(-1, 3), 0);
  assert.equal(areaFrom(Number.NaN, 3), 0);
});

test("tahmin: m² × fiyat, ± pay, 5 dolara yuvarlanır", () => {
  assert.deepEqual(estimate(row, 20, 0.1), { area: 20, low: 215, high: 265, minimumApplied: false });
  assert.deepEqual(estimate(row, 20, 0), { area: 20, low: 240, high: 240, minimumApplied: false });
});

test("tahmin: en düşük iş tutarının altı en düşük tutardan başlar", () => {
  assert.deepEqual(estimate(row, 4, 0.1), { area: 4, low: 100, high: 110, minimumApplied: true });
});

test("tahmin: pasif satır, sıfır alan, sıfır fiyat ya da aşırı alan sonuç vermez", () => {
  assert.equal(estimate({ ...row, active: false }, 10, 0.1), null);
  assert.equal(estimate(row, 0, 0.1), null);
  assert.equal(estimate({ ...row, pricePerM2: 0 }, 10, 0.1), null);
  assert.equal(estimate(row, 100001, 0.1), null);
});

test("para biçimi", () => {
  assert.equal(formatUsd(1250), "1,250 $");
});

test("her hizmetin bir fiyat satırı ve sitemap adresi var", () => {
  const slugs = SERVICES.map((s) => s.slug).sort();
  assert.deepEqual(DEFAULT_PRICES.rows.map((r) => r.slug).sort(), slugs);
  assert.equal(DEFAULT_PRICES.isPlaceholder, true);
  const paths = kibrisfileSitemapPaths();
  assert.equal(paths[0], "/");
  for (const s of slugs) assert.ok(paths.includes(`/hizmet/${s}`), s);
});
