import "server-only";

import { bankTransferDiscountPercent, type ShippingFeeSettings } from "@/lib/commerce/shipping-fee";
import { isCardPaymentEnabled } from "@/lib/integrations/store-payment-integration";
import { storeHasBankTransferDetails } from "@/lib/commerce/payments/bank-transfer-server";
import { getPublishedLegalDocuments, loadLegalStoreContext, renderPublishedDocument } from "@/lib/legal/store-legal";
import { extractWithdrawalDays, type PurchaseInfo } from "@/lib/commerce/purchase-info";

/**
 * Vitrin V1 — ürün sayfasının kargo / ödeme / iade kutuları için veriler.
 * HEPSİ mağazanın gerçek kayıtlarından; olmayan bilgi null döner ve kutu
 * çıkmaz (teslim süresi gibi ayarlarda olmayan bir şey asla yazılmaz):
 *  - kargo: store_shipping_fee_settings (yalnız gerçekten ücret alınıyorsa —
 *    ayar satırı yoksa ücret 0 görünür, bu "ücretsiz kargo" iddiasına
 *    dönüşmesin diye kutu gösterilmez);
 *  - ödeme: ödeme adımıyla aynı kaynak (kart = iyzico entegrasyonu açık;
 *    Havale/EFT = mağaza hesap bilgisi girmiş; kapıda ödeme ödeme adımında
 *    her zaman sunulur, ücreti kargo ayarından);
 *  - iade: yalnız İade ve Cayma metni YAYIMLANMIŞSA; süre o metnin
 *    mağaza ayarlarıyla doldurulmuş hâlinden okunur.
 */
export async function getPurchaseInfo(store: { id: string; name: string; slug: string }, shippingSettings: ShippingFeeSettings): Promise<PurchaseInfo> {
  const [cardEnabled, bankTransferAvailable, legalDocuments] = await Promise.all([
    isCardPaymentEnabled(store.id),
    storeHasBankTransferDetails(store.id),
    getPublishedLegalDocuments(store.id),
  ]);

  const returnsDocument = legalDocuments.get("returns") ?? null;
  let withdrawalDays: number | null = null;
  if (returnsDocument) {
    try {
      const context = await loadLegalStoreContext(store);
      withdrawalDays = extractWithdrawalDays(renderPublishedDocument(returnsDocument, context).text);
    } catch (error) {
      console.error("[commerce/public] getPurchaseInfo returns render failed:", error instanceof Error ? error.message : error);
    }
  }

  return {
    shipping:
      shippingSettings.shippingFee > 0
        ? { fee: shippingSettings.shippingFee, freeShippingThreshold: shippingSettings.freeShippingThreshold }
        : null,
    payments: {
      card: cardEnabled,
      bankTransfer: bankTransferAvailable,
      cashOnDelivery: true,
      codFee: shippingSettings.codFee,
      bankTransferDiscountPercent: bankTransferAvailable ? bankTransferDiscountPercent(shippingSettings) : 0,
    },
    returns: returnsDocument ? { withdrawalDays } : null,
  };
}
