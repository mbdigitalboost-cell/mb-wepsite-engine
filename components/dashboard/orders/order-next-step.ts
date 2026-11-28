import { BANK_TRANSFER_METHOD } from "../../../lib/commerce/payments/bank-transfer.ts";
import { CARD_PAYMENT_METHOD } from "../../../lib/validation/order.ts";
import type { OrderStatus, PaymentStatus } from "../../../lib/supabase/types.ts";

/**
 * Admin Yenileme Faz 2 — SİPARİŞ DETAYI: "sıradaki adım" ve ödeme uyarısı (saf).
 *
 * "Sıradaki adım" yalnız hangi düğmenin öne çıkarılacağını seçer; yeni bir
 * işlem tanımlamaz. `status` türü mevcut durum güncelleme işlemini (aynı
 * `status` alanıyla), `link` türü ise işlemin yapıldığı sayfayı gösterir.
 * Her durum elle değiştirilebilmeye devam eder (detay sayfasındaki form).
 */
export type NextStep =
  | { kind: "status"; label: string; toStatus: OrderStatus }
  | { kind: "link"; label: string; href: string; hint: string };

export function nextOrderStep(order: { status: OrderStatus }, listBase: string): NextStep | null {
  switch (order.status) {
    case "pending":
      return { kind: "status", label: "Siparişi onayla", toStatus: "confirmed" };
    case "confirmed":
      return { kind: "status", label: "Hazırlanmaya başla", toStatus: "preparing" };
    case "preparing":
      // Kargo firması ve desi toplu işlem çubuğunda seçildiği için işlem liste sayfasında yapılır.
      return { kind: "link", label: "Kargoya hazırla", href: `${listBase}?status=preparing`, hint: "Kargo firması ve desi Siparişler › Hazırlanıyor sekmesinde seçilir." };
    case "shipped":
      return { kind: "status", label: "Teslim edildi olarak işaretle", toStatus: "completed" };
    default:
      return null;
  }
}

export type PaymentNotice = { kind: "bank-transfer-unpaid" } | { kind: "card-unpaid" } | null;

/** Ödenmemiş Havale/EFT ya da kart siparişinde gösterilecek uyarı; iptal siparişte uyarı yok. */
export function paymentNotice(order: { status: OrderStatus; payment_method: string | null; payment_status: PaymentStatus }): PaymentNotice {
  if (order.status === "cancelled" || order.payment_status !== "unpaid") return null;
  if (order.payment_method === BANK_TRANSFER_METHOD) return { kind: "bank-transfer-unpaid" };
  if (order.payment_method === CARD_PAYMENT_METHOD) return { kind: "card-unpaid" };
  return null;
}
