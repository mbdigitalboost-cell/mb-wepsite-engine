import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { TEST_ORDER_SHIPPING_NOTE, isTestOrder, splitShippableOrders } from "../lib/integrations/shipping-eligibility.ts";

/**
 * Test siparişleri kargo sağlayıcısına (Basit Kargo) gönderilmez.
 * Kural saf bir fonksiyondur; gönderim yollarının hepsinin bu kuraldan
 * geçtiği kaynak denetimiyle sabitlenir (sunucu modülleri burada çalıştırılamaz).
 */

const real = (id: string) => ({ id, is_test: false });
const testOrder = (id: string) => ({ id, is_test: true });

test("test siparişi atlanır", () => {
  const { shippable, skippedTest } = splitShippableOrders([testOrder("t1")]);
  assert.deepEqual(shippable, []);
  assert.deepEqual(
    skippedTest.map((o) => o.id),
    ["t1"],
  );
  assert.equal(isTestOrder({ is_test: true }), true);
});

test("gerçek sipariş gider", () => {
  const { shippable, skippedTest } = splitShippableOrders([real("r1")]);
  assert.deepEqual(
    shippable.map((o) => o.id),
    ["r1"],
  );
  assert.deepEqual(skippedTest, []);
  assert.equal(isTestOrder({ is_test: false }), false);
});

test("karışık seçimde yalnız gerçek siparişler gider; sıra korunur", () => {
  const { shippable, skippedTest } = splitShippableOrders([real("r1"), testOrder("t1"), real("r2"), testOrder("t2"), real("r3")]);
  assert.deepEqual(
    shippable.map((o) => o.id),
    ["r1", "r2", "r3"],
  );
  assert.deepEqual(
    skippedTest.map((o) => o.id),
    ["t1", "t2"],
  );
  // Hiçbir sipariş kaybolmaz: her biri ya gider ya "atlandı" sayılır.
  assert.equal(shippable.length + skippedTest.length, 5);
});

test("is_test bilinmiyorsa (eksik seçilmiş sorgu) gerçek siparişin kargosu durdurulmaz", () => {
  assert.equal(isTestOrder({}), false);
  assert.equal(isTestOrder({ is_test: null }), false);
  const { shippable, skippedTest } = splitShippableOrders([{ id: "x" } as { id: string; is_test?: boolean }]);
  assert.equal(shippable.length, 1);
  assert.equal(skippedTest.length, 0);
});

test("boş seçim", () => {
  assert.deepEqual(splitShippableOrders([]), { shippable: [], skippedTest: [] });
});

test("bütün gönderim yolları kuraldan geçer: sorgu is_test okur, sağlayıcı çağrısı yalnız ayrılmış liste üzerinde", () => {
  const push = readFileSync(new URL("../lib/integrations/shipping-push.ts", import.meta.url), "utf8");
  const actions = readFileSync(new URL("../app/dashboard/customers/[customerId]/stores/[storeId]/orders/actions.ts", import.meta.url), "utf8");

  // Otomatik gönderim + elle "Tekrar Gönder / Basit Kargo'ya Gönder" (force) aynı fonksiyondan geçer.
  const pushBody = push.slice(push.indexOf("export async function pushOrdersToShippingProvider"), push.indexOf("export async function cancelShippingProviderOrders"));
  assert.match(pushBody, /payment_status, is_test"/);
  assert.match(pushBody, /splitShippableOrders\(/);
  assert.match(pushBody, /for \(const order of shippable\)/);
  assert.equal(pushBody.split("createOrder(").length - 1, 1, "sağlayıcıda sipariş açan tek çağrı olmalı");
  assert.ok(pushBody.indexOf("splitShippableOrders(") < pushBody.indexOf("createOrder("), "ayırma, sağlayıcı çağrısından önce olmalı");
  // force (elle gönderim) test kuralını atlatmaz: ayırma koşulsuzdur.
  assert.doesNotMatch(pushBody, /force\s*\?[^;]*splitShippableOrders|if \(!?force\)[^}]*splitShippableOrders/);

  // "Kargoya Hazırla": oluşturma + barkod ve yalnız barkod yolları.
  const prepareBody = actions.slice(actions.indexOf("export async function bulkPrepareForShipmentAction"), actions.indexOf("export async function retryShipmentPushAction"));
  assert.match(prepareBody, /shipping_provider_order_id, is_test"/);
  assert.match(prepareBody, /const eligibleOrders = splitShippableOrders\(/);
  assert.ok(prepareBody.indexOf("splitShippableOrders(") < prepareBody.indexOf("generateBarcode("));
  assert.ok(prepareBody.indexOf("splitShippableOrders(") < prepareBody.indexOf("createShipment("));
  // Atlanan test siparişi "atlandı" sayısına girer (seçilen − uygun).
  assert.match(prepareBody, /const skippedCount = orderIds\.length - eligibleOrders\.length;/);

  // Sağlayıcıda kayıt/barkod üreten çağrılar yalnız bu iki dosyada.
  assert.equal(actions.split("pushOrdersToShippingProvider(").length - 1, 2);
});

test("sipariş detayında neden yazılır; test siparişinde 'onaylamak gönderir' notu ve gönder düğmesi gösterilmez", () => {
  assert.equal(TEST_ORDER_SHIPPING_NOTE, "Test siparişi — Basit Kargo'ya gönderilmez.");
  const page = readFileSync(new URL("../app/dashboard/customers/[customerId]/stores/[storeId]/orders/[orderId]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /\{TEST_ORDER_SHIPPING_NOTE\}/);
  assert.match(page, /const canRetryShipmentPush = !testOrder &&/);
  assert.match(page, /nextStep\.toStatus === "confirmed" && !testOrder/);
});
