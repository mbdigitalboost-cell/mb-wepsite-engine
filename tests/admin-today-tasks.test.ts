import test from "node:test";
import assert from "node:assert/strict";
import { buildTodayTasks, greetingFor, type TodayCounts } from "../components/dashboard/home/today-tasks.ts";

const B = "/b";
const zero: TodayCounts = { pendingOrders: 0, pendingTestOrders: 0, unpaidTransfers: 0, openReturns: 0, failedShipments: 0, incompleteProducts: 0, invalidBarcodes: 0, lowStock: 0, outOfStock: 0, unreviewedLegalDocs: 0 };

test("iş yoksa boş liste", () => {
  assert.deepEqual(buildTodayTasks(zero, B), []);
});

test("bugünkü Taktikalp verisi", () => {
  const t = buildTodayTasks({ ...zero, pendingOrders: 3, pendingTestOrders: 3, unpaidTransfers: 3, incompleteProducts: 2, invalidBarcodes: 1, unreviewedLegalDocs: 6 }, B);
  assert.deepEqual(
    t.map((x) => x.text),
    ["3 sipariş onay bekliyor (hepsi test)", "3 havale ödemesi bekleniyor", "2 üründe eksik bilgi var (1 barkod geçersiz)", "6 yasal metin hukukçu kontrolü bekliyor"],
  );
  assert.equal(t[0].href, "/b/orders?status=pending");
});

test("karışık test notu yok; stok metni", () => {
  const t = buildTodayTasks({ ...zero, pendingOrders: 4, pendingTestOrders: 1, outOfStock: 2, lowStock: 0 }, B);
  assert.equal(t[0].text, "4 sipariş onay bekliyor");
  assert.equal(t[1].text, "2 ürün tükendi");
  assert.equal(t[1].href, "/b/products?stock=out");
});

test("stok: yalnız azalan ve ikisi birlikte", () => {
  const low = buildTodayTasks({ ...zero, lowStock: 3 }, B);
  assert.equal(low[0].text, "3 ürün azaldı");
  assert.equal(low[0].href, "/b/products?stock=low");
  const both = buildTodayTasks({ ...zero, lowStock: 3, outOfStock: 1 }, B);
  assert.equal(both[0].text, "1 ürün tükendi, 3 ürün azaldı");
  assert.equal(both[0].href, "/b/products?stock=out");
});

test("bütün satırlar sırayla ve doğru hedefle", () => {
  const t = buildTodayTasks({ pendingOrders: 1, pendingTestOrders: 0, unpaidTransfers: 1, openReturns: 2, failedShipments: 1, incompleteProducts: 1, invalidBarcodes: 0, lowStock: 1, outOfStock: 0, unreviewedLegalDocs: 1 }, B);
  assert.deepEqual(t.map((x) => x.key), ["pending", "transfer", "returns", "shipping", "products", "stock", "legal"]);
  assert.equal(t[2].text, "2 iptal/iade talebi yanıt bekliyor");
  assert.equal(t[3].text, "1 sipariş Basit Kargo'ya gönderilemedi");
  assert.equal(t[3].tone, "danger");
  // Hatalı gönderim her durumda olabilir; bağlantı durum süzgeci taşımaz.
  assert.equal(t[3].href, "/b/orders");
  assert.equal(t[4].text, "1 üründe eksik bilgi var");
  assert.equal(t[6].href, "/b/legal");
});

test("selamlama Türkiye saatiyle", () => {
  assert.equal(greetingFor(new Date("2026-11-28T03:00:00Z")), "Günaydın"); // 06:00 TR
  assert.equal(greetingFor(new Date("2026-11-28T10:00:00Z")), "İyi günler"); // 13:00 TR
  assert.equal(greetingFor(new Date("2026-11-28T21:30:00Z")), "İyi akşamlar"); // 00:30 TR
  assert.equal(greetingFor(new Date("2026-11-28T01:59:00Z")), "İyi akşamlar"); // 04:59 TR
  assert.equal(greetingFor(new Date("2026-11-28T21:00:00Z")), "İyi akşamlar"); // 00:00 TR
  assert.equal(greetingFor(new Date("2026-11-28T02:00:00Z")), "Günaydın"); // 05:00 TR
});
