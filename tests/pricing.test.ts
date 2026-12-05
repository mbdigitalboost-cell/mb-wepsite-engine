import test from "node:test";
import assert from "node:assert/strict";
import {
  adCeiling,
  breakEvenPrice,
  calcAtPrice,
  parseNumber,
  roundPrice,
  solvePrice,
  type PricingInput,
} from "../lib/profit/pricing.ts";

/**
 * Satış fiyatı motoru testleri.
 *
 * Bu motor müşterinin fiyatını belirliyor; yanlış hesap doğrudan para
 * kaybettirir. O yüzden testler "çalışıyor mu"ya değil, SAYI DOĞRU MU'ya bakar:
 * her hedef için çözülen fiyat geri konduğunda aynı hedefi vermeli.
 */

const base: PricingInput = {
  buyPrice: 350,
  buyVatMode: "haric",
  buyVatPct: 20,
  sellVatPct: 20,
  payment: { on: true, value: 2.79, extra: 0.25, vatPct: 20 },
  shipping: { on: true, value: 90, vatPct: 20 },
  packaging: { on: true, value: 12, vatPct: 20 },
  ads: { on: true, value: 8, vatPct: 20 },
  returns: { on: true, value: 3 },
  overhead: { on: true, value: 6000, extra: 200, vatPct: 20 },
  withholding: { on: true, value: 1 },
  incomeTax: { on: true, value: 27 },
};

const near = (actual: number, expected: number, tolerance = 1e-6) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `beklenen ${expected}, gelen ${actual} (fark ${Math.abs(actual - expected)})`,
  );

test("KDV hariç satış ve satış KDV'si fiyattan doğru ayrışır", () => {
  const result = calcAtPrice({ ...base, sellVatPct: 20 }, 1200);
  near(result.netSales, 1000);
  near(result.salesVat, 200);
});

test("alış KDV'si moda göre maliyete girer ya da indirilir", () => {
  const haric = calcAtPrice({ ...base, buyPrice: 100, buyVatMode: "haric", buyVatPct: 20 }, 500);
  near(haric.productCost, 100);
  near(haric.productVat, 20);

  const dahil = calcAtPrice({ ...base, buyPrice: 120, buyVatMode: "dahil", buyVatPct: 20 }, 500);
  near(dahil.productCost, 100);
  near(dahil.productVat, 20);

  // İndirilemeyen KDV gider yazılamaz; maliyetin parçası olur.
  const dahilNo = calcAtPrice({ ...base, buyPrice: 120, buyVatMode: "dahilNo", buyVatPct: 20 }, 500);
  near(dahilNo.productCost, 120);
  near(dahilNo.productVat, 0);
});

test("ödenecek KDV = tahsil edilen − indirilecek", () => {
  const result = calcAtPrice(base, 1500);
  near(result.payableVat, result.salesVat - (result.productVat + result.expenseVat));
  near(result.deductibleVat, result.productVat + result.expenseVat);
});

test("stopaj net kârdan DÜŞÜLMEZ — mahsup edilecek peşin ödemedir", () => {
  const withTax = calcAtPrice(base, 1500);
  const without = calcAtPrice({ ...base, withholding: { on: false, value: 1 } }, 1500);
  near(withTax.net, without.net);
  near(withTax.withholding, withTax.netSales * 0.01);
});

test("gelir vergisi yalnız kâr varken alınır", () => {
  const profitable = calcAtPrice(base, 2000);
  near(profitable.incomeTax, profitable.preTax * 0.27);
  near(profitable.net, profitable.preTax - profitable.incomeTax);

  const losing = calcAtPrice(base, 400);
  assert.ok(losing.preTax < 0, "bu fiyatta zarar beklenir");
  assert.equal(losing.incomeTax, 0, "zararda vergi alınmamalı");
  near(losing.net, losing.preTax);
});

test("hedef marj için çözülen fiyat o marjı birebir verir", () => {
  for (const target of [10, 20, 35]) {
    const price = solvePrice(base, "marj", target);
    assert.ok(price !== null, `%${target} marj çözülememeli değil`);
    near(calcAtPrice(base, price).margin * 100, target, 1e-6);
  }
});

test("hedef net kâr için çözülen fiyat o kârı birebir verir", () => {
  for (const target of [50, 250, 1000]) {
    const price = solvePrice(base, "net", target);
    assert.ok(price !== null);
    near(calcAtPrice(base, price).net, target, 1e-6);
  }
});

test("hedef markup için çözülen fiyat o markup'ı birebir verir", () => {
  const price = solvePrice(base, "markup", 30);
  assert.ok(price !== null);
  near(calcAtPrice(base, price).markup * 100, 30, 1e-6);
});

test("başabaş fiyatta kâr sıfırdır", () => {
  const price = breakEvenPrice(base);
  assert.ok(price !== null);
  near(calcAtPrice(base, price).preTax, 0, 1e-6);
});

test("giderler fiyatı tamamen yiyorsa hedef çözülmez (yanlış fiyat üretmez)", () => {
  // Komisyon + reklam toplamı satışın %100'ünü aşarsa fiyat artırmak kurtarmaz.
  const impossible: PricingInput = {
    ...base,
    payment: { on: true, value: 60, extra: 0, vatPct: 0 },
    ads: { on: true, value: 60, vatPct: 0 },
  };
  assert.equal(solvePrice(impossible, "net", 100), null);
  assert.equal(breakEvenPrice(impossible), null);
});

test("ulaşılamayan marj hedefi null döner", () => {
  // Giderler satışın %30'unu yiyorsa %95 marj mümkün değildir.
  assert.equal(solvePrice(base, "marj", 95), null);
});

test("reklam tavanı: o tutarın üstü zarar, ROAS tutarlı", () => {
  const price = 1500;
  const { maxPerOrder, breakEvenRoas } = adCeiling(base, price);
  const atCeiling = calcAtPrice(
    { ...base, ads: { on: true, value: (maxPerOrder / price) * 100, vatPct: 0 } },
    price,
  );
  // Tavan kadar reklam harcanınca kâr sıfıra iner (vergi kârla birlikte düşer).
  assert.ok(atCeiling.net <= 1e-6, `tavanda kâr sıfırlanmalı, gelen ${atCeiling.net}`);
  assert.ok(breakEvenRoas !== null);
  near(breakEvenRoas, price / maxPerOrder);
});

test("yuvarlama hep yukarı — hedefin altına düşürmez", () => {
  near(roundPrice(1234.01, "tam"), 1235);
  near(roundPrice(1234.56, "90"), 1234.9);
  near(roundPrice(1234.95, "90"), 1235.9);
  near(roundPrice(1234.56, "99"), 1234.99);
  near(roundPrice(1234.001, "none"), 1234.01);
  for (const mode of ["tam", "90", "99", "none"] as const) {
    assert.ok(roundPrice(1234.56, mode) >= 1234.56, `${mode} aşağı yuvarlamamalı`);
  }
});

test("Türkçe sayı girdisi okunur", () => {
  assert.equal(parseNumber("1.234,56"), 1234.56);
  assert.equal(parseNumber("1234,56"), 1234.56);
  assert.equal(parseNumber("1234.56"), 1234.56);
  assert.equal(parseNumber(" 90 "), 90);
  assert.equal(parseNumber(""), null);
  assert.equal(parseNumber("abc"), null);
  assert.equal(parseNumber(null), null);
});

test("kapatılan gider hesaba girmez (ve vergi etkisi doğru yansır)", () => {
  const withShipping = calcAtPrice(base, 1500);
  const without = calcAtPrice({ ...base, shipping: { on: false, value: 90, vatPct: 20 } }, 1500);
  // 90 ₺ KDV dahil kargonun gider yazılan kısmı 75 ₺; vergi öncesi kâr bu kadar artar.
  near(without.preTax - withShipping.preTax, 90 / 1.2);
  // Net kâra yansıyan kısım vergi sonrasıdır — gider düşünce matrah da büyür.
  near(without.net - withShipping.net, (90 / 1.2) * (1 - 0.27));
});

test("sabit gider payı aylık adede bölünür, adet sıfırsa yazılmaz", () => {
  const result = calcAtPrice(base, 1500);
  const line = result.lines.find((entry) => entry.key === "overhead");
  assert.ok(line);
  near(line.net + line.vat, 6000 / 200);

  const noQty = calcAtPrice({ ...base, overhead: { on: true, value: 6000, extra: 0, vatPct: 20 } }, 1500);
  assert.equal(
    noQty.lines.find((entry) => entry.key === "overhead"),
    undefined,
    "sıfıra bölme yapılmamalı",
  );
});
