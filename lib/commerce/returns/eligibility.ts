/**
 * Faz 30 — müşteri ne zaman iptal / iade talebi açabilir (saf, testli).
 * Sunucu her talepte AYNI fonksiyonu tekrar çalıştırır (istemciye güvenmez).
 *
 * Yasal güvenli taraf (Mesafeli Sözleşmeler Yönetmeliği — hukuki
 * danışmana teyit ettirin):
 *  - Cayma süresi TESLİMDEN başlar; teslim tarihi bilinmiyorsa talep
 *    ENGELLENMEZ.
 *  - Süre mağaza ayarıdır ama 14 günün altına inemez (DB CHECK + burada).
 */
import type { OrderReturnKind, OrderReturnStatus, OrderStatus, PaymentStatus } from "../../supabase/types.ts";
import type { RefundLineInput } from "./amounts.ts";

export const MIN_RETURN_WINDOW_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface EligibilityOrder {
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  trackingNumber: string | null;
  deliveredAt: string | null;
}

export interface EligibilitySettings {
  returnsEnabled: boolean;
  returnWindowDays: number;
}

export type Eligibility = { allowed: true; deadline?: Date | null } | { allowed: false; reason: string };

function hasOpenRequest(statuses: OrderReturnStatus[]): boolean {
  return statuses.some((status) => status === "requested" || status === "approved" || status === "received");
}

/** Kargoya verilmemiş sipariş: müşteri iptal TALEBİ açabilir (anında iptal yok — admin onaylar). */
export function canRequestCancel(order: EligibilityOrder, settings: EligibilitySettings, existing: OrderReturnStatus[]): Eligibility {
  if (!settings.returnsEnabled) return { allowed: false, reason: "Bu mağazada çevrimiçi iptal talebi henüz açık değil; lütfen mağazayla iletişime geçin." };
  if (hasOpenRequest(existing)) return { allowed: false, reason: "Bu sipariş için açık bir talebiniz var." };
  if (!["pending", "confirmed", "preparing"].includes(order.status)) {
    return { allowed: false, reason: "Sipariş kargoya verildiği için iptal yerine iade talebi oluşturabilirsiniz." };
  }
  if (order.trackingNumber) return { allowed: false, reason: "Siparişin kargo kodu oluşturuldu; teslim aldıktan sonra iade talebi oluşturabilirsiniz." };
  return { allowed: true };
}

/** Teslim edilmiş/kargodaki sipariş: iade (cayma) talebi. */
export function canRequestReturn(
  order: EligibilityOrder,
  settings: EligibilitySettings,
  existing: OrderReturnStatus[],
  now: Date = new Date(),
): Eligibility {
  if (!settings.returnsEnabled) return { allowed: false, reason: "Bu mağazada çevrimiçi iade talebi henüz açık değil; lütfen mağazayla iletişime geçin." };
  if (hasOpenRequest(existing)) return { allowed: false, reason: "Bu sipariş için açık bir talebiniz var." };
  if (order.status !== "shipped" && order.status !== "completed") {
    return { allowed: false, reason: "İade talebi sipariş kargoya verildikten sonra açılabilir." };
  }
  if (order.paymentStatus === "refunded") return { allowed: false, reason: "Bu siparişin ödemesi zaten iade edildi." };
  const windowDays = Math.max(MIN_RETURN_WINDOW_DAYS, settings.returnWindowDays);
  if (!order.deliveredAt) return { allowed: true, deadline: null };
  const deadline = new Date(new Date(order.deliveredAt).getTime() + windowDays * DAY_MS);
  if (now.getTime() > deadline.getTime()) {
    return { allowed: false, reason: `İade süresi (${windowDays} gün) doldu. Sorun yaşadıysanız mağazayla iletişime geçin.` };
  }
  return { allowed: true, deadline };
}

/**
 * Kişiye özel kalem cayma kapsamı dışında sayılır (Mesafeli Sözleşmeler
 * Yönetmeliği md. 15/1-ç). TEK kural; iade sunucusu, iade formu, sepet notu
 * ve yasal metindeki istisna cümlesi hep bunu kullanır:
 *  - ürün "kişiye özel" işaretliyse,
 *  - seçilen ek ürünlerden biri işaretliyse,
 *  - satırda müşterinin seçtiği bir desen varsa (migration 0081, pattern_name).
 */
export function isLinePersonalized(
  productFlag: boolean | null | undefined,
  addonFlags: Array<boolean | null | undefined>,
  patternName?: string | null,
): boolean {
  return Boolean(productFlag) || addonFlags.some(Boolean) || Boolean(patternName?.trim());
}

/** Kişiye özel satırın yanında müşteriye gösterilen kısa not (ürün sayfası, sepet, ödeme özeti). */
export const PERSONALIZED_NO_WITHDRAWAL_NOTE = "Kişiye özel üretildiği için bu seçenekte cayma hakkı yoktur.";
/** İade formunda kilitli satırın gerekçesi. */
export const PERSONALIZED_RETURN_REASON = "Kişiye özel hazırlandığı için cayma kapsamı dışında.";

export interface ReturnSelectableLine {
  id: string;
  productName: string;
  quantity: number;
  lineTotal: number;
  returnedQuantity: number;
  personalized: boolean;
}

/**
 * Talep kalemlerini seçer (saf; sunucu her talepte çalıştırır, istemciye
 * güvenmez). İptal = kalan her şey; iade = müşterinin seçtikleri, kişiye özel
 * satır seçilemez.
 */
export function selectReturnLines(
  kind: OrderReturnKind,
  lines: readonly ReturnSelectableLine[],
  quantities: Record<string, number>,
): { ok: true; selected: RefundLineInput[] } | { ok: false; error: string } {
  const selected: RefundLineInput[] = [];
  for (const line of lines) {
    const remaining = line.quantity - line.returnedQuantity;
    if (remaining <= 0) continue;
    const quantity = kind === "cancel" ? remaining : Math.floor(Number(quantities[line.id] ?? 0));
    if (!quantity) continue;
    if (quantity < 0 || quantity > remaining) return { ok: false, error: "Geçersiz adet seçimi." };
    if (kind === "return" && line.personalized) {
      return { ok: false, error: `"${line.productName}" kişiye özel hazırlandığı için cayma kapsamı dışında.` };
    }
    selected.push({ orderItemId: line.id, lineTotal: line.lineTotal, quantity: line.quantity, returnQuantity: quantity, previouslyReturnedQuantity: line.returnedQuantity });
  }
  return { ok: true, selected };
}

/**
 * Yasal ödeme sayacı: malın taşıyıcıya teslim edildiği (ya da mağazaya
 * ulaştığı) günden itibaren 14 gün. Kalan gün (negatif = gecikti), sayaç
 * başlamadıysa null.
 */
export function refundDaysLeft(handedToCarrierAt: string | null, receivedAt: string | null, now: Date = new Date()): number | null {
  const start = handedToCarrierAt ?? receivedAt;
  if (!start) return null;
  const deadline = new Date(start).getTime() + MIN_RETURN_WINDOW_DAYS * DAY_MS;
  return Math.ceil((deadline - now.getTime()) / DAY_MS);
}

/**
 * Para nasıl iade edilir? (karar tek yerde)
 *  - Kartla (iyzico) ödenmiş ve ödeme kimliği olan sipariş → "iyzico".
 *  - İade (kind=return), kart değil → "iban": kapıda nakit/kart ve havalede
 *    para müşteriden alınmıştır (sistemde "ödendi" işaretlenmemiş olsa bile).
 *  - İptal (kind=cancel), kart değil: ödeme alınmışsa (havale) "iban",
 *    alınmamışsa (kapıda ödeme, henüz teslim yok) "none" — iade edilecek para yok.
 */
export function refundMethodFor(
  kind: "cancel" | "return",
  order: { paymentMethod: string | null; paymentStatus: PaymentStatus; paymentProviderPaymentId: string | null },
): "iyzico" | "iban" | "none" {
  const paid = order.paymentStatus === "paid" || order.paymentStatus === "partially_refunded";
  if (order.paymentMethod === "Kredi Kartı") {
    return paid && order.paymentProviderPaymentId ? "iyzico" : "none";
  }
  if (kind === "return") return "iban";
  return paid ? "iban" : "none";
}
