import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCampaignBanners, formatCampaignAmount, formatCampaignPercent } from "../lib/commerce/campaign-banners.ts";

/** Vitrin V3 — ürün sayfası kampanya kartları: hangi kart, hangi sayı (hepsi ayardan). */

const all = {
  bankTransferDiscountPercent: 10,
  welcomeDiscountPercent: 5,
  isLoggedIn: false,
  freeShippingThreshold: 2000,
  shippingFee: 250,
};

test("misafir, tüm ayarlar açık → 3 kart, sabit sırada, ayardaki sayılarla", () => {
  assert.deepEqual(buildCampaignBanners(all), [
    { kind: "bank_transfer", percent: 10 },
    { kind: "welcome", percent: 5, combinesWithBankTransfer: true },
    { kind: "free_shipping", threshold: 2000, shippingFee: 250 },
  ]);
});

test("ayardaki sayı değişince kart da değişir (kodda sabit oran yok)", () => {
  const banners = buildCampaignBanners({ ...all, bankTransferDiscountPercent: 7.5, welcomeDiscountPercent: 3, freeShippingThreshold: 1500, shippingFee: 120 });
  assert.deepEqual(banners, [
    { kind: "bank_transfer", percent: 7.5 },
    { kind: "welcome", percent: 3, combinesWithBankTransfer: true },
    { kind: "free_shipping", threshold: 1500, shippingFee: 120 },
  ]);
});

test("oturum açık → hoş geldin kartı yok (2 kart)", () => {
  assert.deepEqual(
    buildCampaignBanners({ ...all, isLoggedIn: true }).map((b) => b.kind),
    ["bank_transfer", "free_shipping"],
  );
});

test("havale oranı 0 (ya da hesap bilgisi yok) → havale kartı yok; hoş geldin 'birleşir' demez", () => {
  const banners = buildCampaignBanners({ ...all, bankTransferDiscountPercent: 0 });
  assert.deepEqual(banners.map((b) => b.kind), ["welcome", "free_shipping"]);
  assert.deepEqual(banners[0], { kind: "welcome", percent: 5, combinesWithBankTransfer: false });
});

test("hoş geldin oranı 0 → hoş geldin kartı yok (misafirde de)", () => {
  assert.deepEqual(buildCampaignBanners({ ...all, welcomeDiscountPercent: 0 }).map((b) => b.kind), ["bank_transfer", "free_shipping"]);
});

test("ücretsiz kargo eşiği 0 ya da yok → kargo kartı yok", () => {
  assert.deepEqual(buildCampaignBanners({ ...all, freeShippingThreshold: 0 }).map((b) => b.kind), ["bank_transfer", "welcome"]);
  assert.deepEqual(buildCampaignBanners({ ...all, freeShippingThreshold: null }).map((b) => b.kind), ["bank_transfer", "welcome"]);
});

test("kargo ücreti 0 → 'eşik üstü ücretsiz' kartı yok (zaten her sipariş ücretsiz)", () => {
  assert.deepEqual(buildCampaignBanners({ ...all, shippingFee: 0 }).map((b) => b.kind), ["bank_transfer", "welcome"]);
});

test("hepsi 0 → hiç kart yok; negatif/NaN değerler 0 sayılır", () => {
  assert.deepEqual(buildCampaignBanners({ bankTransferDiscountPercent: 0, welcomeDiscountPercent: 0, isLoggedIn: false, freeShippingThreshold: 0, shippingFee: 0 }), []);
  assert.deepEqual(buildCampaignBanners({ bankTransferDiscountPercent: -5, welcomeDiscountPercent: Number.NaN, isLoggedIn: false, freeShippingThreshold: 2000, shippingFee: -1 }), []);
});

test("biçim: yüzde önde, tutar binlik noktalı ve kuruşsuz", () => {
  assert.equal(formatCampaignPercent(10), "%10");
  assert.equal(formatCampaignPercent(7.5), "%7,5");
  assert.equal(formatCampaignAmount(2000), "2.000 TL");
  assert.equal(formatCampaignAmount(250), "250 TL");
  assert.equal(formatCampaignAmount(99.9), "99,9 TL");
});
