import "server-only";

import { createSupabasePublicClient } from "@/lib/supabase/public";
import { NO_SHIPPING_FEE_SETTINGS, type ShippingFeeSettings } from "@/lib/commerce/shipping-fee";
import { storeHasBankTransferDetails } from "@/lib/commerce/payments/bank-transfer-server";

/**
 * Faz 31 — mağazanın kargo ücreti ayarı. Herkese açık okuma (RLS: yayındaki
 * mağaza) — sepet, duyuru şeridi, ürün sayfası ve sipariş oluşturma aynı
 * kaynağı kullanır. Satır yoksa / okunamazsa: ücret yok, iddia yok.
 *
 * Vitrin V2 — Havale/EFT indirimi: mağazanın geçerli Havale bilgisi (IBAN)
 * yoksa yüzde 0 sayılır; indirim vitrinde, ödeme sayfasında ve siparişte
 * hiçbir yerde gösterilmez/uygulanmaz.
 */
export async function getShippingFeeSettings(storeId: string): Promise<ShippingFeeSettings> {
  const client = createSupabasePublicClient();
  const [{ data, error }, hasBankTransfer] = await Promise.all([
    client
      .from("store_shipping_fee_settings")
      .select("shipping_fee, free_shipping_threshold, threshold_basis, cod_fee, bank_transfer_discount_percent")
      .eq("store_id", storeId)
      .maybeSingle(),
    storeHasBankTransferDetails(storeId),
  ]);
  if (error) console.error("[shipping-fee] settings read failed:", error.message);
  if (!data) return NO_SHIPPING_FEE_SETTINGS;
  return {
    shippingFee: Number(data.shipping_fee),
    freeShippingThreshold: data.free_shipping_threshold === null ? null : Number(data.free_shipping_threshold),
    thresholdBasis: data.threshold_basis,
    codFee: Number(data.cod_fee),
    bankTransferDiscountPercent: hasBankTransfer ? Number(data.bank_transfer_discount_percent ?? 0) : 0,
  };
}
