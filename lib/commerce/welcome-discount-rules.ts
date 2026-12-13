/**
 * Vitrin V2 — İLK ÜYELİK (HOŞ GELDİN) İNDİRİMİ: saf kurallar (testli:
 * tests/vitrin-v2-payment.test.ts). Veri erişimi lib/commerce/welcome-discount.ts.
 *
 * Kullanıcı kararı (2026-12-13): üye olanın ilk siparişinde otomatik %X
 * (kod yok, tek seferlik). Misafire yok. Ayar store_settings.customer_settings
 * içinde `welcome_discount_percent` (JSON, şema değişikliği yok); 0 = kapalı.
 *
 * Uygulama mevcut 'auto' indirim yolundan geçer (lib/commerce/discount-rules.ts):
 * satır müşterinin kendi adına (created_by = müşterinin auth id'si) açılır,
 * max_uses = 1. Kod girilirse kod kazanır (mevcut kural). Havale/EFT indirimi
 * ayrı katmandır ve bununla birleşir (lib/commerce/shipping-fee.ts).
 *
 * Kötüye kullanım notu: her yeni e-posta bir indirim demektir — kullanıcının
 * kabul ettiği risk; ek önlem yok.
 */

export const WELCOME_DISCOUNT_MAX_PERCENT = 50;

/** customer_settings JSON'undan geçerli yüzde; yok/bozuk/aralık dışı → 0 (kapalı). */
export function welcomeDiscountPercentFromSettings(customerSettings: unknown): number {
  if (!customerSettings || typeof customerSettings !== "object" || Array.isArray(customerSettings)) return 0;
  const raw = (customerSettings as Record<string, unknown>).welcome_discount_percent;
  const value = typeof raw === "string" ? Number(raw.replace(",", ".")) : Number(raw);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(Math.round(value * 100) / 100, WELCOME_DISCOUNT_MAX_PERCENT);
}

/** customer_settings'e yüzdeyi yazar; diğer anahtarlar korunur. */
export function withWelcomeDiscountPercent(customerSettings: unknown, percent: number): Record<string, unknown> {
  const base =
    customerSettings && typeof customerSettings === "object" && !Array.isArray(customerSettings) ? { ...(customerSettings as Record<string, unknown>) } : {};
  base.welcome_discount_percent = Math.max(0, Math.min(Math.round(percent * 100) / 100, WELCOME_DISCOUNT_MAX_PERCENT));
  return base;
}

export interface WelcomeGrantInput {
  percent: number;
  /** Mağaza müşterisi satırı bu istekte mi oluştu? (Eski üyeye geriye dönük verilmez.) */
  isNewCustomer: boolean;
  /** Bu müşteri için daha önce açılmış hoş geldin satırı var mı? (İdempotent.) */
  alreadyGranted: boolean;
}

/** Hoş geldin satırı açılmalı mı? */
export function shouldGrantWelcomeDiscount(input: WelcomeGrantInput): boolean {
  return input.percent > 0 && input.isNewCustomer && !input.alreadyGranted;
}

/** Açılacak customer_discounts satırı (service-role ile yazılır). */
export function welcomeDiscountRow(input: { storeId: string; storeCustomerId: string; userId: string; percent: number }) {
  return {
    store_id: input.storeId,
    store_customer_id: input.storeCustomerId,
    discount_type: "auto" as const,
    code: null,
    value_type: "percentage" as const,
    value: input.percent,
    max_uses: 1,
    is_active: true,
    // Hoş geldin işareti: müşterinin kendi adına açılan 'auto' satırı (discount-rules.ts isWelcomeDiscountRow).
    created_by: input.userId,
  };
}
