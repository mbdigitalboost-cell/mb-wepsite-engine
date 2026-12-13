"use server";

import { storeBase } from "@/lib/sites/store-href";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logAuditEvent } from "@/lib/auth/audit-log";
import { CARD_PAYMENT_METHOD, PAYMENT_METHODS } from "@/lib/validation/order";
import { notifyOrderPlacedAfterResponse } from "@/lib/commerce/order-emails/service";
import { computeShippingCharges } from "@/lib/commerce/shipping-fee";
import { getShippingFeeSettings } from "@/lib/commerce/public/shipping-fee-settings";

/**
 * Faz 22 — "Başka yöntem seç": kart ödemesi başarısız olan/vazgeçilen
 * sipariş İKİNCİ bir sipariş açmadan kapıda ödeme / havaleye çevrilir.
 * Yalnızca hâlâ unpaid + pending + payment_method='Kredi Kartı' olan satır
 * güncellenir (WHERE şartları) — ödenmiş ya da işleme alınmış sipariş
 * değişmez. Vitrin V2: yeni yöntemin kapıda ödeme bedeli / Havale indirimi
 * siparişe yazılır (ödeme sayfasında yöntem satırında önceden gösterilir). Sipariş uuid'si tahmin edilemez; müşteri bu sayfaya zaten
 * uuid ile geldi, ek bir oturum şartı yok (misafir sipariş de olabilir).
 * Ardından /sepet?siparis=<uuid>&odeme=yontem → başarı ekranı + sepet temizlenir.
 */
export async function switchPaymentMethodAction(storeSlug: string, orderId: string, formData: FormData): Promise<void> {
  const store = await getStoreBySlug(storeSlug);
  if (!store) redirect(`${storeBase(storeSlug)}/sepet`);

  const method = String(formData.get("paymentMethod") ?? "");
  if (!(PAYMENT_METHODS as readonly string[]).includes(method)) {
    redirect(`${storeBase(storeSlug)}/odeme/${orderId}?hata=yontem`);
  }

  const admin = createSupabaseAdminClient();
  // Vitrin V2 — yeni yöntemin ücreti/indirimi (kapıda ödeme bedeli, Havale/EFT
  // indirimi) sipariş oluşturmadaki AYNI hesapla yeniden bulunur. Ürün, indirim
  // ve kargo tutarları siparişte kayıtlı haliyle kalır.
  const { data: current } = await admin
    .from("orders")
    .select("subtotal, discount_amount")
    .eq("id", orderId)
    .eq("store_id", store.id)
    .maybeSingle();
  if (!current) redirect(`${storeBase(storeSlug)}/odeme/${orderId}`);
  const settings = await getShippingFeeSettings(store.id);
  const charges = computeShippingCharges({
    itemsTotal: Number(current.subtotal),
    discountAmount: Number(current.discount_amount ?? 0),
    paymentMethod: method,
    settings,
  });
  const { data: updated } = await admin
    .from("orders")
    .update({
      payment_method: method,
      payment_provider: null,
      payment_provider_token: null,
      payment_error: null,
      cod_fee: charges.codFee,
      payment_discount_amount: charges.paymentDiscount,
      payment_discount_percent: charges.paymentDiscountPercent,
    })
    .eq("id", orderId)
    .eq("store_id", store.id)
    .eq("payment_status", "unpaid")
    .eq("status", "pending")
    .eq("payment_method", CARD_PAYMENT_METHOD)
    .select("id, order_number");

  if (!updated || updated.length === 0) {
    redirect(`${storeBase(storeSlug)}/odeme/${orderId}`);
  }

  const { data: storeRow } = await admin.from("stores").select("customer_id").eq("id", store.id).maybeSingle();
  await logAuditEvent({
    userId: null,
    customerId: storeRow?.customer_id ?? null,
    action: "order.payment_method_switch",
    entityType: "order",
    entityId: orderId,
    metadata: {
      from: CARD_PAYMENT_METHOD,
      to: method,
      orderNumber: updated[0].order_number,
      codFee: charges.codFee,
      paymentDiscount: charges.paymentDiscount,
    },
  });
  if (storeRow?.customer_id) {
    revalidatePath(`/dashboard/customers/${storeRow.customer_id}/stores/${store.id}/orders`);
  }

  // Faz 40 — sipariş artık kapıda ödeme/havale: onay e-postası şimdi gider
  // (kartken ödenmediği için gönderilmemişti). Yanıttan sonra gönderilir; hata fırlatmaz.
  await notifyOrderPlacedAfterResponse(store.id, orderId);

  redirect(`${storeBase(storeSlug)}/sepet?siparis=${orderId}&odeme=yontem`);
}
