import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BANK_TRANSFER_METHOD,
  ORDERS_TABS,
  activeOrdersTab,
  hasExtraFilters,
  ordersHref,
  parseOrderSearch,
  parseOrdersFilters,
  tabOverrides,
  topBarSearchHref,
} from "../components/dashboard/orders/orders-filters.ts";

/** Admin Yenileme Faz 2 — Siparişler listesinin modeli (saf). */

test("sekmeler: sıra, etiket ve sayaçlı olanlar", () => {
  assert.deepEqual(
    ORDERS_TABS.map((t) => [t.key, t.label, t.counted]),
    [
      ["all", "Tümü", false],
      ["pending", "Onay bekliyor", true],
      ["confirmed", "Onaylandı", true],
      ["preparing", "Hazırlanıyor", true],
      ["shipped", "Kargoda", true],
      ["completed", "Tamamlandı", false],
      ["transfer", "Havale bekleyen", true],
      ["cancelled", "İptal", false],
    ],
  );
  assert.equal(BANK_TRANSFER_METHOD, "Havale-EFT");
});

test("eski status bağlantıları doğru sekme", () => {
  assert.equal(activeOrdersTab(parseOrdersFilters({ status: "confirmed" })), "confirmed");
  assert.equal(activeOrdersTab(parseOrdersFilters({ status: "preparing" })), "preparing");
  assert.equal(activeOrdersTab(parseOrdersFilters({ status: "shipped" })), "shipped");
  assert.equal(activeOrdersTab(parseOrdersFilters({ status: "bogus" })), "all");
  assert.equal(activeOrdersTab(parseOrdersFilters({ transfer: "unpaid" })), "transfer");
  assert.equal(activeOrdersTab(parseOrdersFilters({})), "all");
  assert.equal(parseOrdersFilters({ card: "pending" }).card, "pending");
  assert.equal(activeOrdersTab(parseOrdersFilters({ card: "pending" })), "all");
  // Banner parametreleriyle gelen eski adres de aynı sekmeyi açar.
  assert.equal(activeOrdersTab(parseOrdersFilters({ status: "preparing", shipmentCreated: "2", shipmentSkipped: "1" })), "preparing");
});

test("bozuk parametreler yok sayılır", () => {
  const f = parseOrdersFilters({ status: "x", paymentStatus: "y", from: "dün", to: "2026-13", transfer: "paid", card: "all", page: "-3", hideTest: "true", q: "   " });
  assert.deepEqual(f, { hideTest: false, page: 1 });
  assert.equal(parseOrdersFilters({ page: "abc" }).page, 1);
  assert.equal(parseOrdersFilters({ page: "4" }).page, 4);
  assert.equal(parseOrdersFilters({ from: "2026-11-01", to: "2026-11-28" }).to, "2026-11-28");
});

test("href banner taşımaz, sayfa 1 yazılmaz, hideTest ve q taşınır", () => {
  const f = parseOrdersFilters({ status: "pending", q: "ali", hideTest: "1", page: "1", bulkUpdated: "3" });
  assert.equal(ordersHref("/o", f), "/o?status=pending&q=ali&hideTest=1");
  assert.equal(ordersHref("/o", f, { status: undefined, page: 2 }), "/o?q=ali&hideTest=1&page=2");
  assert.equal(ordersHref("/o", parseOrdersFilters({})), "/o");
  const all = parseOrdersFilters({ shipmentCreated: "1", shipmentErrors: "x", cardUnpaidConfirmed: "2", bulkSkipped: "1" });
  assert.equal(ordersHref("/o", all), "/o");
});

test("sekme değiştirince diğer filtreler korunur, sayfa 1'e döner", () => {
  const f = parseOrdersFilters({ status: "pending", q: "ali", hideTest: "1", page: "3", from: "2026-11-01" });
  const transfer = ORDERS_TABS.find((t) => t.key === "transfer")!;
  const shipped = ORDERS_TABS.find((t) => t.key === "shipped")!;
  const all = ORDERS_TABS.find((t) => t.key === "all")!;
  assert.equal(ordersHref("/o", f, tabOverrides(transfer)), "/o?transfer=unpaid&from=2026-11-01&q=ali&hideTest=1");
  assert.equal(ordersHref("/o", f, tabOverrides(shipped)), "/o?status=shipped&from=2026-11-01&q=ali&hideTest=1");
  assert.equal(ordersHref("/o", f, tabOverrides(all)), "/o?from=2026-11-01&q=ali&hideTest=1");
  // Menüdeki "Kargo takibi" bağlantısıyla aynı adres.
  assert.equal(ordersHref("/o", parseOrdersFilters({}), tabOverrides(shipped)), "/o?status=shipped");
});

test("ek filtre var mı", () => {
  assert.equal(hasExtraFilters(parseOrdersFilters({ status: "pending" })), false);
  assert.equal(hasExtraFilters(parseOrdersFilters({ q: "ali" })), true);
  assert.equal(hasExtraFilters(parseOrdersFilters({ hideTest: "1" })), true);
  assert.equal(hasExtraFilters(parseOrdersFilters({ card: "pending" })), true);
});

test("arama: sipariş no ve telefon", () => {
  assert.deepEqual(parseOrderSearch("#27"), { kind: "digits", orderNumber: 27, phoneFragment: null });
  assert.deepEqual(parseOrderSearch("0555 123 45 67"), { kind: "digits", orderNumber: null, phoneFragment: "5551234567" });
  assert.deepEqual(parseOrderSearch("+90 555 123 45 67"), { kind: "digits", orderNumber: null, phoneFragment: "5551234567" });
  assert.deepEqual(parseOrderSearch("(555) 123-45-67"), { kind: "digits", orderNumber: null, phoneFragment: "5551234567" });
  assert.deepEqual(parseOrderSearch("4567"), { kind: "digits", orderNumber: 4567, phoneFragment: "4567" });
  assert.deepEqual(parseOrderSearch("05000000040"), { kind: "digits", orderNumber: null, phoneFragment: "5000000040" });
});

test("arama: metin ve boş", () => {
  assert.deepEqual(parseOrderSearch("  Ayşe "), { kind: "text", term: "Ayşe" });
  assert.deepEqual(parseOrderSearch("ali@ornek.example"), { kind: "text", term: "ali@ornek.example" });
  assert.deepEqual(parseOrderSearch("27a"), { kind: "text", term: "27a" });
  assert.equal(parseOrderSearch("a"), null);
  assert.equal(parseOrderSearch("   "), null);
  assert.equal(parseOrderSearch(undefined), null);
  assert.equal(parseOrderSearch("# -"), null);
});

test("üst çubuk araması", () => {
  assert.equal(topBarSearchHref("/b", "27"), "/b/orders?q=27");
  assert.equal(topBarSearchHref("/b", "#27"), "/b/orders?q=%2327");
  assert.equal(topBarSearchHref("/b", "kılıf"), "/b/products?q=k%C4%B1l%C4%B1f");
  assert.equal(topBarSearchHref("/b", " "), "/b/products");
  // 9 haneden uzun rakam sipariş numarası olamaz (telefon); ürün aramasına gider.
  assert.equal(topBarSearchHref("/b", "05551234567"), "/b/products?q=05551234567");
});
