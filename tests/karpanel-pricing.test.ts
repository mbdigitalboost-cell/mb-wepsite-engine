import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cheapestPerAnalysis,
  formatTry,
  parseKarpanelPricing,
  singleAnalysisPrice,
} from "../lib/sites/karpanel/pricing.ts";

/** [karpanel] Fiyat okuma/biçimleme — müşteriye para gösteriyoruz, yanlış olamaz. */

const ROWS = [
  { key: "abonelik", value: { aylik_try: 599, lansman_try: 399, lansman_ay: 3, lansman_kisi: 20 } },
  {
    key: "kredi_paketleri",
    value: [
      { adet: 10, fiyat_try: 1999.99 },
      { adet: 1, fiyat_try: 299.99 },
      { adet: 3, fiyat_try: 699.99 },
    ],
  },
  { key: "kredi_kurallari", value: { cache_gun: 30, aylik_lite: 2, gunluk_derin: 3, gecerlilik_ay: 6 } },
];

test("tam sayı kuruşsuz, ondalıklı iki haneli biçimlenir", () => {
  assert.equal(formatTry(599), "599 ₺");
  assert.equal(formatTry(299.99), "299,99 ₺");
  assert.equal(formatTry(1999.99), "1.999,99 ₺");
});

test("settings satırları fiyat nesnesine çevrilir ve paketler adede göre sıralanır", () => {
  const pricing = parseKarpanelPricing(ROWS);
  assert.equal(pricing.monthlyTry, 599);
  assert.equal(pricing.launchTry, 399);
  assert.equal(pricing.launchMonths, 3);
  assert.deepEqual(
    pricing.creditPacks.map((pack) => pack.qty),
    [1, 3, 10],
  );
  assert.equal(pricing.monthlyLite, 2);
  assert.equal(pricing.cacheDays, 30);
});

test("analiz başına tutar paketten hesaplanır", () => {
  const pricing = parseKarpanelPricing(ROWS);
  assert.equal(singleAnalysisPrice(pricing), 299.99);
  assert.equal(cheapestPerAnalysis(pricing), 199.999);
});

test("settings yoksa fiyat gösterilmez (null), kurallar varsayılana düşer", () => {
  const pricing = parseKarpanelPricing([]);
  assert.equal(pricing.monthlyTry, null);
  assert.equal(pricing.launchTry, null);
  assert.deepEqual(pricing.creditPacks, []);
  assert.equal(singleAnalysisPrice(pricing), null);
  assert.equal(cheapestPerAnalysis(pricing), null);
  assert.equal(pricing.monthlyLite, 2);
  assert.equal(pricing.cacheDays, 30);
});

test("bozuk paket kayıtları atılır, sağlamlar kalır", () => {
  const pricing = parseKarpanelPricing([
    { key: "kredi_paketleri", value: [{ adet: 0, fiyat_try: 10 }, { adet: 2, fiyat_try: "abc" }, { adet: 5, fiyat_try: 500 }] },
  ]);
  assert.deepEqual(pricing.creditPacks, [{ qty: 5, priceTry: 500, perAnalysisTry: 100 }]);
});

test("sıfır ya da eksi abonelik ücreti gösterilmez", () => {
  const pricing = parseKarpanelPricing([{ key: "abonelik", value: { aylik_try: 0, lansman_try: -5 } }]);
  assert.equal(pricing.monthlyTry, null);
  assert.equal(pricing.launchTry, null);
});
