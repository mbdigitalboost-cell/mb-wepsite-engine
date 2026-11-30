import assert from "node:assert/strict";
import { test } from "node:test";
import { orderProfit, summarize, type ProfitOrderInput } from "../lib/profit/engine.ts";

/** [shared] Kâr motoru — markasız; örnek sayılar uydurma. */

const base: ProfitOrderInput = { orderedAt: "2026-11-01", status: "Teslim", total: 1000, shippingCost: 80, paymentFee: 20, itemsCost: 400 };

test("teslim: net = ciro - ürün - kargo - komisyon; tahmini değil", () => {
  const profit = orderProfit(base);
  assert.equal(profit.net, 500);
  assert.equal(profit.estimated, false);
  assert.equal(profit.counted, true);
});

test("kargoda/hazırlanıyor: aynı hesap ama TAHMİNİ", () => {
  assert.equal(orderProfit({ ...base, status: "Kargoda" }).estimated, true);
  assert.equal(orderProfit({ ...base, status: "Hazırlanıyor" }).net, 500);
});

test("iptal: hiç sayılmaz", () => {
  const profit = orderProfit({ ...base, status: "İptal" });
  assert.equal(profit.counted, false);
  assert.equal(profit.net, 0);
});

test("iade: ciro 0, ürün stoka döner, kargo İKİ KEZ yazılır", () => {
  const profit = orderProfit({ ...base, status: "İade" });
  assert.equal(profit.revenue, 0);
  assert.equal(profit.productCost, 0);
  assert.equal(profit.shipping, 160);
  assert.equal(profit.net, -160);
  assert.equal(profit.estimated, false);
});

test("summarize: günler doldurulur, reklam gün bazlı düşer, toplamlar tutar", () => {
  const orders: ProfitOrderInput[] = [
    base,
    { ...base, orderedAt: "2026-11-02", status: "Kargoda" },
    { ...base, orderedAt: "2026-11-02", status: "İade" },
    { ...base, orderedAt: "2026-11-03", status: "İptal" },
  ];
  const ads = new Map([
    ["2026-11-01", 200],
    ["2026-11-03", 50],
  ]);
  const summary = summarize(orders, ads, "2026-11-01", "2026-11-03");
  assert.equal(summary.days.length, 3);
  const [day1, day2, day3] = summary.days;
  assert.equal(day1.net, 300); // 500 - 200 reklam
  assert.equal(day1.estimated, false);
  assert.equal(day2.orders, 2);
  assert.equal(day2.net, 500 - 160); // kargoda + iade
  assert.equal(day2.estimated, true);
  assert.equal(day3.orders, 0); // iptal sayılmadı
  assert.equal(day3.net, -50); // yalnız reklam
  assert.equal(summary.totals.net, 300 + 340 - 50);
  assert.equal(summary.totals.revenue, 2000);
  assert.equal(summary.totals.adSpend, 250);
});
