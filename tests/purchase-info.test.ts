import assert from "node:assert/strict";
import { test } from "node:test";
import { extractWithdrawalDays, paymentMethodLabels } from "../lib/commerce/purchase-info.ts";

/** Vitrin V1 — ürün sayfası kargo/ödeme/iade kutuları yalnız gerçek veriden. */

test("extractWithdrawalDays yayımlanmış metindeki cayma süresini okur", () => {
  assert.equal(extractWithdrawalDays("Ürünü teslim aldığınız günden itibaren **14 gün** içinde gerekçe göstermeden cayma hakkınız vardır."), 14);
  assert.equal(extractWithdrawalDays("Alıcı cayma hakkını teslimden itibaren 30 gün boyunca kullanabilir."), 30);
});

test("extractWithdrawalDays süre yoksa null döner (uydurmaz)", () => {
  assert.equal(extractWithdrawalDays("İade koşulları için bizimle iletişime geçin."), null);
  assert.equal(extractWithdrawalDays(""), null);
});

test("paymentMethodLabels yalnız açık yöntemleri listeler", () => {
  const fmt = (value: number) => `${value} TL`;
  assert.deepEqual(paymentMethodLabels({ card: false, bankTransfer: false, cashOnDelivery: true, codFee: 0, bankTransferDiscountPercent: 0 }, fmt), ["Kapıda ödeme"]);
  assert.deepEqual(paymentMethodLabels({ card: true, bankTransfer: true, cashOnDelivery: true, codFee: 50, bankTransferDiscountPercent: 0 }, fmt), [
    "Kredi / banka kartı (iyzico güvenli ödeme)",
    "Havale / EFT",
    "Kapıda ödeme (+50 TL hizmet bedeli)",
  ]);
});

test("Vitrin V2 — Ödeme kutusu Havale/EFT indirimini ve kapıda ödeme bedelini yazar", () => {
  const fmt = (value: number) => `₺${value}`;
  assert.deepEqual(paymentMethodLabels({ card: false, bankTransfer: true, cashOnDelivery: true, codFee: 200, bankTransferDiscountPercent: 10 }, fmt), [
    "Havale / EFT — %10 indirim",
    "Kapıda ödeme (+₺200 hizmet bedeli)",
  ]);
  // Havale bilgisi yoksa indirim satırı da yok.
  assert.deepEqual(paymentMethodLabels({ card: false, bankTransfer: false, cashOnDelivery: true, codFee: 0, bankTransferDiscountPercent: 10 }, fmt), ["Kapıda ödeme"]);
});
