/**
 * [karpanel] Fiyat okuma ve biçimleme — kullanıcı isteği (2026-12-01):
 * "sitede fiyatları göreceği bir kısım yok, analizde ne kadar para
 * ödeyeceğini bilmiyor".
 *
 * Tek kaynak karpanel.settings'tir (MB panelinden yönetilir); hiçbir fiyat
 * koda SABİT YAZILMAZ. settings okunamazsa fiyat GÖSTERİLMEZ — yanlış fiyat
 * göstermektense hiç göstermemek doğrudur (müşteri parasını ilgilendirir).
 *
 * İstemci bileşenleri de kullandığı için "server-only" DEĞİL; sunucuda
 * okunan değerler prop olarak aşağı verilir.
 */

export interface CreditPack {
  qty: number;
  priceTry: number;
  /** Analiz başına düşen tutar — paket avantajı görünsün diye. */
  perAnalysisTry: number;
}

export interface KarpanelPricing {
  /** Aylık abonelik ücreti; settings yoksa null. */
  monthlyTry: number | null;
  /** Lansman kampanyası (varsa): ilk N ay bu fiyattan. */
  launchTry: number | null;
  launchMonths: number | null;
  creditPacks: CreditPack[];
  /** Aboneliğe dahil aylık Lite analiz hakkı. */
  monthlyLite: number;
  /** Günlük derin analiz talep sınırı. */
  dailyDeep: number;
  /** Aynı adres bu kadar gün içinde tekrar istenirse kredi düşmez. */
  cacheDays: number;
  /** Ücretsiz deneme süresi (gün) — onayla başlar. */
  demoDays: number;
  /** Yüklenen kredilerin geçerlilik süresi (ay). */
  creditValidityMonths: number;
}

interface SettingRow {
  key: string;
  value: unknown;
}

/** Türk Lirası: tam sayıysa kuruş gösterme (599 ₺), değilse iki hane (299,99 ₺). */
export function formatTry(amount: number): string {
  const whole = Number.isInteger(amount);
  return `${new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amount)} ₺`;
}

/** settings satırlarını (key/value) fiyat nesnesine çevirir. */
export function parseKarpanelPricing(rows: SettingRow[] | null | undefined): KarpanelPricing {
  const byKey = new Map((rows ?? []).map((row) => [row.key, row.value]));

  const subscription = (byKey.get("abonelik") ?? {}) as {
    aylik_try?: number;
    lansman_try?: number;
    lansman_ay?: number;
    demo_gun?: number;
  };
  const rules = (byKey.get("kredi_kurallari") ?? {}) as {
    aylik_lite?: number;
    gunluk_derin?: number;
    cache_gun?: number;
    gecerlilik_ay?: number;
  };
  const packsRaw = byKey.get("kredi_paketleri");
  const packs: CreditPack[] = Array.isArray(packsRaw)
    ? packsRaw
        .map((entry) => {
          const pack = (entry ?? {}) as { adet?: number; fiyat_try?: number };
          const qty = Number(pack.adet);
          const priceTry = Number(pack.fiyat_try);
          if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(priceTry) || priceTry < 0) return null;
          return { qty, priceTry, perAnalysisTry: priceTry / qty };
        })
        .filter((pack): pack is CreditPack => pack !== null)
        .sort((a, b) => a.qty - b.qty)
    : [];

  const positive = (value: unknown): number | null => {
    const num = Number(value);
    return Number.isFinite(num) && num > 0 ? num : null;
  };

  return {
    monthlyTry: positive(subscription.aylik_try),
    launchTry: positive(subscription.lansman_try),
    launchMonths: positive(subscription.lansman_ay),
    creditPacks: packs,
    monthlyLite: Number(rules.aylik_lite ?? 2),
    dailyDeep: Number(rules.gunluk_derin ?? 3),
    cacheDays: Number(rules.cache_gun ?? 30),
    demoDays: Number(subscription.demo_gun ?? 14),
    creditValidityMonths: Number(rules.gecerlilik_ay ?? 6),
  };
}

/** En ucuz analiz birim fiyatı (en büyük paketten) — "…'den başlayan" metni için. */
export function cheapestPerAnalysis(pricing: KarpanelPricing): number | null {
  if (pricing.creditPacks.length === 0) return null;
  return Math.min(...pricing.creditPacks.map((pack) => pack.perAnalysisTry));
}

/** Tek analizin liste fiyatı (1'lik paket, yoksa en küçük paketin birim fiyatı). */
export function singleAnalysisPrice(pricing: KarpanelPricing): number | null {
  const single = pricing.creditPacks.find((pack) => pack.qty === 1);
  if (single) return single.priceTry;
  return pricing.creditPacks[0]?.perAnalysisTry ?? null;
}
