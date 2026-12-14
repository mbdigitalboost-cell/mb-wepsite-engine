/**
 * Vitrin V3 — kampanya kartları (ürün sayfası; ileride sepet). SAF kural:
 * hangi kartın, hangi sayıyla gösterileceği. Sayıların hepsi mağazanın kendi
 * ayarlarından gelir; burada hiçbir oran ya da tutar sabit değildir.
 *  - Havale: purchase-info'daki bankTransferDiscountPercent (Havale/EFT hesap
 *    bilgisi yoksa zaten 0) > 0.
 *  - Hoş geldin: store_settings.customer_settings'teki yüzde > 0 VE ziyaretçi
 *    oturum açmamış (üye olan zaten kazanmış ya da kullanmıştır).
 *  - Kargo: ücretsiz kargo eşiği > 0 VE gerçekten kargo ücreti alınıyor
 *    (ücret 0 ise "eşik üstü ücretsiz" iddiası anlamsız; V1 kargo kutusuyla
 *    aynı ilke).
 * Şartı tutmayan kart listeye girmez; sıra sabittir (havale, hoş geldin, kargo).
 * Testler: tests/campaign-banners.test.ts.
 */

export interface CampaignBannerInput {
  bankTransferDiscountPercent: number;
  welcomeDiscountPercent: number;
  isLoggedIn: boolean;
  freeShippingThreshold: number | null;
  shippingFee: number;
}

export type CampaignBanner =
  | { kind: "bank_transfer"; percent: number }
  | { kind: "welcome"; percent: number; combinesWithBankTransfer: boolean }
  | { kind: "free_shipping"; threshold: number; shippingFee: number };

export function buildCampaignBanners(input: CampaignBannerInput): CampaignBanner[] {
  const banners: CampaignBanner[] = [];
  const bankPercent = positive(input.bankTransferDiscountPercent);
  const welcomePercent = positive(input.welcomeDiscountPercent);
  const threshold = positive(input.freeShippingThreshold ?? 0);
  const fee = positive(input.shippingFee);

  if (bankPercent > 0) banners.push({ kind: "bank_transfer", percent: bankPercent });
  if (welcomePercent > 0 && !input.isLoggedIn) {
    banners.push({ kind: "welcome", percent: welcomePercent, combinesWithBankTransfer: bankPercent > 0 });
  }
  if (threshold > 0 && fee > 0) banners.push({ kind: "free_shipping", threshold, shippingFee: fee });
  return banners;
}

/** "%10" — Türkçe yazımda yüzde işareti önde; ondalık varsa virgülle. */
export function formatCampaignPercent(value: number): string {
  return `%${value.toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;
}

/** "2.000 TL" — kuruş yoksa ondalıksız. */
export function formatCampaignAmount(value: number): string {
  return `${value.toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} TL`;
}

function positive(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}
