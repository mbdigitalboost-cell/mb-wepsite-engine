import assert from "node:assert/strict";
import { test } from "node:test";
import { nextOrderStep, paymentNotice } from "../components/dashboard/orders/order-next-step.ts";
import { buildOrderTimeline, type AuditRow } from "../components/dashboard/orders/order-timeline.ts";

/** Admin Yenileme Faz 2 — sipariş detayı: sıradaki adım, ödeme uyarısı, geçmiş (saf). */

const O = "o-1";

test("sıradaki adım", () => {
  assert.deepEqual(nextOrderStep({ status: "pending" }, "/l"), { kind: "status", label: "Siparişi onayla", toStatus: "confirmed" });
  assert.deepEqual(nextOrderStep({ status: "confirmed" }, "/l"), { kind: "status", label: "Hazırlanmaya başla", toStatus: "preparing" });
  assert.equal(nextOrderStep({ status: "preparing" }, "/l")?.kind, "link");
  assert.equal((nextOrderStep({ status: "preparing" }, "/l") as { href: string }).href, "/l?status=preparing");
  assert.deepEqual(nextOrderStep({ status: "shipped" }, "/l"), { kind: "status", label: "Teslim edildi olarak işaretle", toStatus: "completed" });
  assert.equal(nextOrderStep({ status: "cancelled" }, "/l"), null);
  assert.equal(nextOrderStep({ status: "completed" }, "/l"), null);
});

test("ödeme uyarısı", () => {
  assert.deepEqual(paymentNotice({ status: "pending", payment_method: "Havale-EFT", payment_status: "unpaid" }), { kind: "bank-transfer-unpaid" });
  assert.deepEqual(paymentNotice({ status: "confirmed", payment_method: "Kredi Kartı", payment_status: "unpaid" }), { kind: "card-unpaid" });
  assert.equal(paymentNotice({ status: "cancelled", payment_method: "Havale-EFT", payment_status: "unpaid" }), null);
  assert.equal(paymentNotice({ status: "pending", payment_method: "Havale-EFT", payment_status: "paid" }), null);
  assert.equal(paymentNotice({ status: "pending", payment_method: "Kapıda Nakit", payment_status: "unpaid" }), null);
  assert.equal(paymentNotice({ status: "pending", payment_method: null, payment_status: "unpaid" }), null);
});

test("geçmiş: tekil, toplu, fromStatus'suz ve bilinmeyen", () => {
  const rows: AuditRow[] = [
    { id: "a", action: "order.create", entity_id: O, metadata: { paymentMethod: "Havale-EFT" }, created_at: "2026-11-28T10:00:00Z" },
    { id: "b", action: "order.status_update", entity_id: null, metadata: { bulk: true, orderIds: [O, "o-2"], status: "confirmed" }, created_at: "2026-11-28T11:00:00Z" },
    { id: "c", action: "order.status_update", entity_id: null, metadata: { orderIds: [O], fromStatus: "confirmed", toStatus: "preparing" }, created_at: "2026-11-28T12:00:00Z" },
    { id: "d", action: "order.status_update", entity_id: "o-2", metadata: { status: "cancelled" }, created_at: "2026-11-28T13:00:00Z" },
    { id: "e", action: "order.something_new", entity_id: O, metadata: null, created_at: "2026-11-28T14:00:00Z" },
  ];
  const t = buildOrderTimeline(O, rows);
  assert.deepEqual(
    t.map((e) => e.id),
    ["e", "c", "b", "a"],
  );
  assert.equal(t[1].title, "Durum: Onaylandı → Hazırlanıyor");
  assert.equal(t[2].title, "Durum: Onaylandı");
  assert.equal(t[2].detail, "Toplu işlem");
  assert.equal(t[0].title, "İşlem: order.something_new");
  assert.equal(t[3].title, "Sipariş oluşturuldu");
  assert.equal(t[3].detail, "Havale-EFT");
});

test("geçmiş: tekil durum, ödeme, test işareti; iptal ve ödendi tonları", () => {
  const rows: AuditRow[] = [
    { id: "1", action: "order.status_update", entity_id: O, metadata: { status: "cancelled" }, created_at: "2026-11-28T10:00:00Z" },
    { id: "2", action: "order.payment_status_update", entity_id: O, metadata: { paymentStatus: "paid" }, created_at: "2026-11-28T10:01:00Z" },
    { id: "3", action: "order.test_flag", entity_id: O, metadata: { isTest: true }, created_at: "2026-11-28T10:02:00Z" },
    { id: "4", action: "order.test_flag", entity_id: O, metadata: { isTest: false }, created_at: "2026-11-28T10:03:00Z" },
    { id: "5", action: "order.shipping_info_update", entity_id: O, metadata: { carrier: "Örnek Kargo", trackingNumber: "TR1" }, created_at: "2026-11-28T10:04:00Z" },
  ];
  const byId = new Map(buildOrderTimeline(O, rows).map((e) => [e.id, e]));
  assert.equal(byId.get("1")!.title, "Durum: İptal Edildi");
  assert.equal(byId.get("1")!.tone, "danger");
  assert.equal(byId.get("1")!.detail, null);
  assert.equal(byId.get("2")!.title, "Ödeme durumu: Ödendi");
  assert.equal(byId.get("2")!.tone, "success");
  assert.equal(byId.get("3")!.title, "Test olarak işaretlendi");
  assert.equal(byId.get("4")!.title, "Test işareti kaldırıldı");
  assert.equal(byId.get("5")!.detail, "Örnek Kargo · TR1");
});

test("geçmiş: kargo kayıtları kendi kimlik listeleriyle bağlanır; başka siparişin hatası bu siparişe yazılmaz", () => {
  const rows: AuditRow[] = [
    { id: "p", action: "order.shipment_push", entity_id: null, metadata: { pushedOrderIds: [O], failedCount: 1, force: false }, created_at: "2026-11-28T10:00:00Z" },
    { id: "q", action: "order.shipment_push", entity_id: null, metadata: { pushedOrderIds: ["o-2"], failedCount: 0 }, created_at: "2026-11-28T10:01:00Z" },
    { id: "r", action: "order.shipment_prepare", entity_id: null, metadata: { bulk: true, createdOrderIds: [O], failedCount: 0 }, created_at: "2026-11-28T10:02:00Z" },
    { id: "s", action: "order.shipment_cancel", entity_id: null, metadata: { cancelledOrderIds: [O] }, created_at: "2026-11-28T10:03:00Z" },
    { id: "w", action: "order.shipment_webhook", entity_id: O, metadata: { providerStatus: "SHIPPED" }, created_at: "2026-11-28T10:04:00Z" },
  ];
  const t = buildOrderTimeline(O, rows);
  assert.deepEqual(
    t.map((e) => e.id),
    ["w", "s", "r", "p"],
  );
  const push = t.find((e) => e.id === "p")!;
  assert.equal(push.title, "Basit Kargo'ya gönderildi");
  assert.equal(push.tone, "neutral");
  assert.equal(t.find((e) => e.id === "r")!.title, "Kargo barkodu oluşturuldu");
  assert.equal(t.find((e) => e.id === "s")!.title, "Basit Kargo kaydı silindi");
  assert.equal(t.find((e) => e.id === "w")!.detail, "SHIPPED");
});

test("geçmiş: bozuk metadata satırı gizlemez, ham değer yazılır; aynı kayıt iki kez gelse tek satır", () => {
  const rows: AuditRow[] = [
    { id: "x", action: "order.status_update", entity_id: O, metadata: { status: "bilinmeyen_durum" }, created_at: "2026-11-28T10:00:00Z" },
    { id: "x", action: "order.status_update", entity_id: O, metadata: { status: "bilinmeyen_durum" }, created_at: "2026-11-28T10:00:00Z" },
    { id: "y", action: "order.status_update", entity_id: O, metadata: {}, created_at: "2026-11-28T10:01:00Z" },
    { id: "z", action: "order.payment_status_update", entity_id: O, metadata: { orderIds: "bozuk" }, created_at: "2026-11-28T10:02:00Z" },
  ];
  const t = buildOrderTimeline(O, rows);
  assert.equal(t.length, 3);
  assert.equal(t.find((e) => e.id === "x")!.title, "Durum: bilinmeyen_durum");
  assert.equal(t.find((e) => e.id === "y")!.title, "Durum: ?");
  assert.equal(t.find((e) => e.id === "z")!.title, "Ödeme durumu: ?");
  assert.deepEqual(buildOrderTimeline(O, []), []);
});
