/**
 * [karpanel] Pazar Radarı'nın analiz edebildiği pazarlar.
 *
 * Kullanıcı kararı (2026-12-05): "pazar radarına mesela abd pazarı avrupa
 * pazarı vs araştırma da olsun seçsin müşteri". Üç pazar seçildi; rapordaki
 * rakamlar yerel parayla YAZILIR, yanında TL karşılığı verilir.
 *
 * Meta Reklam Kütüphanesi ÜLKE bazlı çalışır — "Avrupa" tek bir ülke değil,
 * birkaç ülkenin birlikte taranmasıdır. `countries` doğrudan Ad Library ve
 * Apify aktörlerine giden ISO kodlarıdır.
 *
 * Bu dosya SAF: veritabanı okumaz, para birimi kuru tutmaz. Pazarın
 * ekonomik varsayımları (KDV, kargo, kapıda ödeme, iade oranı) koda
 * yazılmaz — karpanel.settings['pazar_varsayimlari'] içinde durur ki
 * rapor üreticisi oradan okusun ve yeniden yayın gerekmeden güncellenebilsin.
 */

export const KARPANEL_MARKET_KEYS = ["tr", "us", "eu"] as const;
export type KarpanelMarketKey = (typeof KARPANEL_MARKET_KEYS)[number];

export interface KarpanelMarket {
  key: KarpanelMarketKey;
  /** Müşteriye görünen ad. */
  label: string;
  /** Meta Reklam Kütüphanesi / Apify ülke kodları. */
  countries: readonly string[];
  /** Raporun yerel para birimi. */
  currency: "TRY" | "USD" | "EUR";
  symbol: "₺" | "$" | "€";
  /** Seçim kutusunun altında görünen tek satır. */
  hint: string;
}

export const KARPANEL_MARKETS: readonly KarpanelMarket[] = [
  {
    key: "tr",
    label: "Türkiye",
    countries: ["TR"],
    currency: "TRY",
    symbol: "₺",
    hint: "Kapıda ödeme ağırlıklı pazar; iade ve çift kargo yükü hesaba katılır.",
  },
  {
    key: "us",
    label: "ABD",
    countries: ["US"],
    currency: "USD",
    symbol: "$",
    hint: "Kapıda ödeme yok, kartla ön ödeme. Rakamlar dolar, yanında TL karşılığı.",
  },
  {
    key: "eu",
    label: "Avrupa",
    countries: ["DE", "FR", "NL", "IT", "ES"],
    currency: "EUR",
    symbol: "€",
    hint: "Almanya, Fransa, Hollanda, İtalya ve İspanya birlikte taranır.",
  },
];

export const KARPANEL_DEFAULT_MARKET: KarpanelMarketKey = "tr";

export function isKarpanelMarketKey(value: unknown): value is KarpanelMarketKey {
  return typeof value === "string" && (KARPANEL_MARKET_KEYS as readonly string[]).includes(value);
}

/** Bilinmeyen değer varsayılana düşer — eski kayıtlar market'siz olabilir. */
export function karpanelMarket(key: unknown): KarpanelMarket {
  const found = KARPANEL_MARKETS.find((market) => market.key === key);
  return found ?? KARPANEL_MARKETS.find((market) => market.key === KARPANEL_DEFAULT_MARKET)!;
}

/** Listelerde ve e-postada kullanılan kısa etiket. */
export function karpanelMarketLabel(key: unknown): string {
  return karpanelMarket(key).label;
}
