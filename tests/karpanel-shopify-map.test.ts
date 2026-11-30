import assert from "node:assert/strict";
import { test } from "node:test";
import {
  allowStatusUpdate,
  isCodOrder,
  mapShopifyOrder,
  mapShopifyStatus,
  type ProductRef,
  type ShopifyOrderPayload,
} from "../lib/sites/karpanel/shopify-map.ts";

/** [karpanel] Shopify → Kârdayım sipariş eşlemesi. */

const products: ProductRef[] = [
  { id: "p1", name: "Çiçekli Termos", sku: "TRM-01", unitCost: 165 },
  { id: "p2", name: "Yılan Kolye", sku: null, unitCost: 80 },
];

const baseOrder: ShopifyOrderPayload = {
  name: "#1001",
  created_at: "2026-11-30T14:00:00+03:00",
  financial_status: "pending",
  fulfillment_status: null,
  total_price: "598.00",
  total_shipping_price_set: { shop_money: { amount: "99.00" } },
  payment_gateway_names: ["Cash on Delivery (COD)"],
  customer: { first_name: "Ayşe", last_name: "Yılmaz", phone: null },
  shipping_address: { name: "Ayşe Yılmaz", phone: "+90 532 111 22 33", city: "İstanbul" },
  line_items: [
    { sku: "trm-01", title: "Çiçekli Termos 500ml", quantity: 2, price: "249.50" },
    { sku: null, title: "Yılan Kolye", quantity: 1, price: "99.00" },
    { sku: "YOK-99", title: "Bilinmeyen Ürün", quantity: 1, price: "0.00" },
  ],
};

test("mapShopifyOrder: SKU ve ad eşleşmesi, maliyetler, müşteri ve kargo alanları", () => {
  const mapped = mapShopifyOrder(baseOrder, products);
  assert.ok(mapped);
  assert.equal(mapped.orderNo, "#1001");
  assert.equal(mapped.orderedAt, "2026-11-30");
  assert.equal(mapped.status, "Hazırlanıyor");
  assert.equal(mapped.cod, true);
  assert.equal(mapped.customerName, "Ayşe Yılmaz");
  assert.equal(mapped.city, "İstanbul");
  assert.equal(mapped.total, 598);
  assert.equal(mapped.shippingCost, 99);
  assert.equal(mapped.items.length, 3);
  // SKU büyük/küçük harf duyarsız eşleşir; maliyet ürün kartından gelir.
  assert.deepEqual(mapped.items[0], { productId: "p1", name: "Çiçekli Termos", qty: 2, unitPrice: 249.5, unitCost: 165 });
  // SKU yoksa ada bakılır.
  assert.equal(mapped.items[1].productId, "p2");
  assert.equal(mapped.items[1].unitCost, 80);
  // Hiç eşleşmeyen kalem 0 maliyetle, Shopify adıyla düşer.
  assert.equal(mapped.items[2].productId, null);
  assert.equal(mapped.items[2].unitCost, 0);
  assert.equal(mapped.items[2].name, "Bilinmeyen Ürün");
});

test("durum eşlemesi: iptal > iade > kargoda > hazırlanıyor; Teslim asla üretilmez", () => {
  assert.equal(mapShopifyStatus({ ...baseOrder, cancelled_at: "2026-11-30T15:00:00Z" }), "İptal");
  assert.equal(mapShopifyStatus({ ...baseOrder, financial_status: "refunded" }), "İade");
  assert.equal(mapShopifyStatus({ ...baseOrder, fulfillment_status: "fulfilled" }), "Kargoda");
  assert.equal(mapShopifyStatus(baseOrder), "Hazırlanıyor");
});

test("kapıda ödeme tespiti: cod/manual/kapıda yakalanır, kart yakalanmaz", () => {
  assert.equal(isCodOrder({ payment_gateway_names: ["manual"] }), true);
  assert.equal(isCodOrder({ payment_gateway_names: ["Kapıda Ödeme"] }), true);
  assert.equal(isCodOrder({ payment_gateway_names: ["iyzico"] }), false);
  assert.equal(isCodOrder({ payment_gateway_names: [] }), false);
});

test("allowStatusUpdate: elle Teslim webhook'la geri alınmaz, İade/İptal hep işler", () => {
  assert.equal(allowStatusUpdate("Teslim", "Kargoda"), false);
  assert.equal(allowStatusUpdate("Teslim", "İade"), true);
  assert.equal(allowStatusUpdate("Hazırlanıyor", "Kargoda"), true);
  assert.equal(allowStatusUpdate("Kargoda", "Kargoda"), false);
  assert.equal(allowStatusUpdate("İade", "Kargoda"), false);
});

test("sipariş no yoksa eşleme reddedilir; order_number yedeği çalışır", () => {
  assert.equal(mapShopifyOrder({ ...baseOrder, name: "" }, products)?.orderNo, undefined);
  assert.equal(mapShopifyOrder({ ...baseOrder, name: null, order_number: 1002 }, products)?.orderNo, "#1002");
});
