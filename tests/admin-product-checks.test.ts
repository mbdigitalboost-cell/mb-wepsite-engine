import assert from "node:assert/strict";
import { test } from "node:test";
import { PRODUCT_ISSUE_LABELS, gtinStatus, productIssues, productReadiness, summarizeIssues } from "../components/dashboard/products/product-checks.ts";

/** Admin Yenileme Faz 3 — barkod (GTIN), eksik bilgi ve "Hazır mı?" (saf). Yalnız uyarıdır; kaydetmeyi engellemez. */

test("GTIN", () => {
  assert.equal(gtinStatus("8680000000018"), "invalid"); // kayıtlı, kontrol hanesi tutmayan değer
  assert.equal(gtinStatus("8680000000013"), "valid");
  assert.equal(gtinStatus("4006381333931"), "valid"); // EAN-13
  assert.equal(gtinStatus("96385074"), "valid"); // EAN-8
  assert.equal(gtinStatus("036000291452"), "valid"); // UPC-A
  assert.equal(gtinStatus("10614141000415"), "valid"); // GTIN-14
  assert.equal(gtinStatus("10614141000416"), "invalid");
  assert.equal(gtinStatus("  "), "missing");
  assert.equal(gtinStatus(""), "missing");
  assert.equal(gtinStatus(null), "missing");
  assert.equal(gtinStatus(undefined), "missing");
  assert.equal(gtinStatus("86800-0000001"), "invalid");
  assert.equal(gtinStatus("12345"), "invalid");
  assert.equal(gtinStatus("868000000001X"), "invalid");
  // Baştaki/sondaki boşluk kırpılır.
  assert.equal(gtinStatus(" 4006381333931 "), "valid");
});

test("eksik bilgi", () => {
  const ok = { imageCount: 3, description: "x", shortDescription: null, barcode: null, price: 1000 };
  assert.deepEqual(productIssues(ok), []);
  assert.deepEqual(productIssues({ ...ok, imageCount: 0, description: " ", barcode: "8680000000018", price: 0 }), ["no-image", "no-description", "invalid-barcode", "no-price"]);
  // Barkodun hiç olmaması eksik değildir; kısa açıklama tek başına yeterlidir.
  assert.deepEqual(productIssues({ ...ok, barcode: "  " }), []);
  assert.deepEqual(productIssues({ ...ok, description: null, shortDescription: "kısa" }), []);
  assert.deepEqual(productIssues({ ...ok, barcode: "4006381333931" }), []);
  assert.deepEqual(Object.values(PRODUCT_ISSUE_LABELS), ["Görsel yok", "Açıklama yok", "Barkod geçersiz", "Fiyat girilmemiş"]);
});

test("hazır mı", () => {
  const r = productReadiness({ imageCount: 3, description: "x", shortDescription: null, barcode: "8680000000018", price: 1000, isActive: true, hasVariantsWithoutStock: false });
  assert.deepEqual(
    r.map((i) => [i.label, i.ok]),
    [
      ["Görsel var", true],
      ["Açıklama var", true],
      ["Fiyat girildi", true],
      ["Barkod geçerli", false],
      ["Renklerin stoğu var", true],
      ["Yayında", true],
    ],
  );
  assert.equal(r[3].hint, "Kontrol hanesi tutmuyor; Google Alışveriş'te hata verir.");
});

test("hazır mı: barkod yoksa eksik sayılmaz; taslak ve stoksuz renk işaretlenir", () => {
  const r = productReadiness({ imageCount: 0, description: null, shortDescription: null, barcode: null, price: 0, isActive: false, hasVariantsWithoutStock: true });
  const byLabel = new Map(r.map((i) => [i.label, i]));
  assert.equal(byLabel.get("Barkod geçerli")!.ok, true);
  assert.equal(byLabel.get("Barkod geçerli")!.hint, "Barkod girilmemiş (zorunlu değil)");
  assert.equal(byLabel.get("Yayında")!.ok, false);
  assert.equal(byLabel.get("Yayında")!.hint, "Taslak — sitede görünmüyor.");
  assert.equal(byLabel.get("Renklerin stoğu var")!.ok, false);
  assert.equal(byLabel.get("Görsel var")!.ok, false);
  assert.equal(byLabel.get("Fiyat girildi")!.ok, false);
});

test("uyarı özeti: en sık iki sorun, sayılarıyla", () => {
  assert.equal(summarizeIssues([["invalid-barcode"]]), "1 barkod geçersiz");
  assert.equal(summarizeIssues([["no-image", "no-description"], ["no-image"], ["invalid-barcode", "no-image"]]), "3 görsel yok, 1 açıklama yok");
  assert.equal(summarizeIssues([]), "");
});
