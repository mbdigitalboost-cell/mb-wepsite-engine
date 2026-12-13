/**
 * Faz 31 — KARGO ÜCRETİ ve SİPARİŞ TOPLAMI (tek modül; saf, testli:
 * tests/shipping-fee.test.ts). Sunucu (sipariş oluşturma, iyzico, Basit
 * Kargo, iade, rapor) ve vitrin (sepet, duyuru şeridi, ürün sayfası) aynı
 * fonksiyonları kullanır. Ücret HER ZAMAN sunucuda hesaplanır; istemcideki
 * hesap yalnız gösterim içindir.
 *
 * Kurallar:
 *  - Ücretsiz kargo: sınırın baktığı tutar (varsayılan İNDİRİM ÖNCESİ ürün
 *    tutarı) ≥ sınır → kargo 0; değilse shipping_fee. Sınır null → her zaman
 *    ücret. Kullanıcı kararı (2026-11-16): "2.100 TL alışverişte indirim kodu
 *    tutarı 1.900'e düşürse bile kargo ücretsiz; 1.900 TL'de 250 TL kargo."
 *  - Kapıda ödeme (Kapıda Nakit / Kapıda Kart) → cod_fee; diğerleri 0.
 *  - Vitrin V2 — Havale/EFT indirimi: yalnız Havale-EFT seçiliyse, taban
 *    (ürünler − müşteri indirimi), kargo HARİÇ; yüzde mağaza ayarından.
 *    Kullanıcı kararı (2026-12-13): indirimler birleşir (önce üyelik/kod
 *    indirimi, sonra kalan ürün tutarına havale indirimi).
 *  - Toplam = ürünler − indirim − ödeme indirimi + kargo + kapıda ödeme
 *    ücreti (kuruş, 2 hane).
 *  - İndirim kodunun minimum sepet tutarı ürün tutarına bakar (kargo dahil
 *    değil) — lib/commerce/discounts.ts değişmedi.
 */

const k = (value: number) => Math.round(Number(value || 0) * 100);
const tl = (kurus: number) => kurus / 100;

export type ThresholdBasis = "before_discount" | "after_discount";

export interface ShippingFeeSettings {
  shippingFee: number;
  /** null = hiçbir tutarda ücretsiz kargo yok. */
  freeShippingThreshold: number | null;
  thresholdBasis: ThresholdBasis;
  codFee: number;
  /**
   * Vitrin V2 — Havale/EFT indirimi yüzdesi (0 = kapalı). Okuyucu
   * (getShippingFeeSettings) mağazanın geçerli Havale bilgisi yoksa 0 verir:
   * IBAN'ı olmayan mağazada indirim hiçbir yerde gösterilmez/uygulanmaz.
   */
  bankTransferDiscountPercent: number;
}

/** Mağazanın ayar satırı yoksa: ücret YOK ve "ücretsiz kargo" iddiası da yok (eski davranış). */
export const NO_SHIPPING_FEE_SETTINGS: ShippingFeeSettings = {
  shippingFee: 0,
  freeShippingThreshold: null,
  thresholdBasis: "before_discount",
  codFee: 0,
  bankTransferDiscountPercent: 0,
};

export const CASH_ON_DELIVERY_METHODS = ["Kapıda Nakit", "Kapıda Kart"] as const;

/** lib/commerce/payments/bank-transfer.ts BANK_TRANSFER_METHOD ile aynı (bu modül saf kalsın diye kopya; test eşitliği doğrular). */
export const BANK_TRANSFER_PAYMENT_METHOD = "Havale-EFT";

export function isBankTransferMethod(method: string | null | undefined): boolean {
  return method === BANK_TRANSFER_PAYMENT_METHOD;
}

/** Geçerli (0–50 arası) Havale/EFT indirim yüzdesi; ayar yok/bozuksa 0. */
export function bankTransferDiscountPercent(settings: Pick<ShippingFeeSettings, "bankTransferDiscountPercent">): number {
  const value = Number(settings.bankTransferDiscountPercent ?? 0);
  return Number.isFinite(value) && value > 0 ? Math.min(value, 50) : 0;
}

/** Havale/EFT indirimi (kuruş): taban × yüzde, kuruşa yuvarlanır. */
function bankTransferDiscountKurus(baseKurus: number, percent: number): number {
  if (percent <= 0 || baseKurus <= 0) return 0;
  return Math.min(baseKurus, Math.round((baseKurus * percent) / 100));
}

/** Ürün sayfası / vitrin: bu fiyatın Havale/EFT ile ödenecek hali; indirim yoksa null. */
export function bankTransferPrice(price: number, settings: Pick<ShippingFeeSettings, "bankTransferDiscountPercent">): number | null {
  const percent = bankTransferDiscountPercent(settings);
  if (percent <= 0) return null;
  const base = k(price);
  return tl(base - bankTransferDiscountKurus(base, percent));
}

export function isCashOnDeliveryMethod(method: string | null | undefined): boolean {
  return (CASH_ON_DELIVERY_METHODS as readonly string[]).includes(method ?? "");
}

export interface ShippingCharges {
  shippingFee: number;
  codFee: number;
  /** Vitrin V2 — Havale/EFT indirimi (TL); yöntem havale değilse ya da ayar 0 ise 0. */
  paymentDiscount: number;
  /** Uygulanan Havale/EFT indirim yüzdesi; indirim yoksa null (sipariş anlık görüntüsü). */
  paymentDiscountPercent: number | null;
  freeShipping: boolean;
  /** Ücretsiz kargoya kalan tutar (sınır yoksa ya da zaten ücretsizse null). */
  amountToFreeShipping: number | null;
  /** Ürünler − indirim − ödeme indirimi + kargo + kapıda ödeme ücreti. */
  grandTotal: number;
}

export function computeShippingCharges(input: {
  itemsTotal: number;
  discountAmount: number;
  paymentMethod: string | null | undefined;
  settings: ShippingFeeSettings;
}): ShippingCharges {
  const items = k(input.itemsTotal);
  const discount = Math.min(k(input.discountAmount), items);
  const basisAmount = input.settings.thresholdBasis === "after_discount" ? items - discount : items;
  const threshold = input.settings.freeShippingThreshold === null ? null : k(input.settings.freeShippingThreshold);
  const fee = k(input.settings.shippingFee);

  const freeShipping = fee === 0 || (threshold !== null && basisAmount >= threshold);
  const shipping = freeShipping ? 0 : fee;
  const cod = isCashOnDeliveryMethod(input.paymentMethod) ? k(input.settings.codFee) : 0;
  const amountToFreeShipping = !freeShipping && threshold !== null ? tl(threshold - basisAmount) : null;
  const percent = isBankTransferMethod(input.paymentMethod) ? bankTransferDiscountPercent(input.settings) : 0;
  const paymentDiscount = bankTransferDiscountKurus(items - discount, percent);

  return {
    shippingFee: tl(shipping),
    codFee: tl(cod),
    paymentDiscount: tl(paymentDiscount),
    paymentDiscountPercent: paymentDiscount > 0 ? percent : null,
    freeShipping,
    amountToFreeShipping,
    grandTotal: tl(items - discount - paymentDiscount + shipping + cod),
  };
}

/** Kayıtlı bir siparişin müşteriden alınan toplamı (tek tanım). Faz 31 öncesi siparişlerde ücretler 0. */
export function orderGrandTotal(order: {
  subtotal: number | string;
  discount_amount?: number | string | null;
  shipping_fee?: number | string | null;
  cod_fee?: number | string | null;
  /** Vitrin V2 — Havale/EFT indirimi; V2 öncesi siparişlerde 0. */
  payment_discount_amount?: number | string | null;
}): number {
  const items = k(Number(order.subtotal));
  const discount = Math.min(k(Number(order.discount_amount ?? 0)), items);
  const paymentDiscount = Math.min(k(Number(order.payment_discount_amount ?? 0)), items - discount);
  return tl(items - discount - paymentDiscount + k(Number(order.shipping_fee ?? 0)) + k(Number(order.cod_fee ?? 0)));
}

/** Vitrinde "ücretsiz kargo" iddiası gösterilebilir mi? (sınır var VE gerçekten ücret alınıyor) */
export function hasFreeShippingOffer(settings: ShippingFeeSettings): boolean {
  return settings.freeShippingThreshold !== null && settings.shippingFee > 0;
}

function formatTlShort(value: number): string {
  return value.toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** Duyuru şeridi / güven rozeti metni; iddia yoksa null (gösterilmez). Ör. "2.000 TL Üzeri Ücretsiz Kargo". */
export function freeShippingClaim(settings: ShippingFeeSettings): string | null {
  if (!hasFreeShippingOffer(settings) || settings.freeShippingThreshold === null) return null;
  return `${formatTlShort(settings.freeShippingThreshold)} TL Üzeri Ücretsiz Kargo`;
}

/** Ürün sayfası: bu ürün tek başına ücretsiz kargo sınırını geçiyor mu? */
export function productQualifiesForFreeShipping(unitPrice: number, settings: ShippingFeeSettings): boolean {
  return hasFreeShippingOffer(settings) && settings.freeShippingThreshold !== null && k(unitPrice) >= k(settings.freeShippingThreshold);
}

/**
 * Faz 34 — "Ücretsiz kargoya ₺X kaldı" teşviki (sepet, sepete ekleme geri
 * bildirimi). computeShippingCharges ile AYNI hesap (eşik varsayılan olarak
 * indirim ÖNCESİ ürün tutarına bakar). Sınır yoksa ya da ücret alınmıyorsa
 * `show: false` — hiçbir teşvik metni gösterilmez. Sepette indirim henüz
 * bilinmez; "indirim sonrası" bazlı mağazada gösterilen kalan tutar indirim
 * öncesine göredir (ödeme adımındaki sunucu özeti kesin olanı gösterir).
 */
export interface FreeShippingProgress {
  show: boolean;
  reached: boolean;
  /** Kalan tutar (TL); ulaşıldıysa 0. */
  remaining: number;
  /** 0–1 arası doluluk. */
  ratio: number;
  threshold: number;
}

export function freeShippingProgress(itemsTotal: number, settings: ShippingFeeSettings): FreeShippingProgress {
  if (!hasFreeShippingOffer(settings) || settings.freeShippingThreshold === null || settings.freeShippingThreshold <= 0) {
    return { show: false, reached: false, remaining: 0, ratio: 0, threshold: 0 };
  }
  const charges = computeShippingCharges({ itemsTotal, discountAmount: 0, paymentMethod: null, settings });
  const threshold = settings.freeShippingThreshold;
  const remaining = charges.amountToFreeShipping ?? 0;
  return {
    show: true,
    reached: charges.freeShipping,
    remaining,
    ratio: charges.freeShipping ? 1 : Math.max(0, Math.min(1, itemsTotal / threshold)),
    threshold,
  };
}
