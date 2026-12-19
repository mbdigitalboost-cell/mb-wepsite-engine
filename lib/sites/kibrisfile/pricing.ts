/* [kibrisfile] m² fiyat hesaplayıcı — saf hesap (test edilir: tests/kibrisfile-pricing.test.ts).
   Fiyatlar panelden girilir (kibrisfile_prices tablosu, migration 0082). Tablo boşsa ya da
   erişilemezse aşağıdaki VARSAYILANLAR kullanılır.
   DİKKAT: varsayılan tutarlar müşterinin fiyatı DEĞİLDİR, yer tutucudur. Müşteri fiyatlarını
   bildirene kadar `isPlaceholder` true kalır ve sitede "örnek fiyat" uyarısı görünür. */

export interface PriceRow {
  slug: string;
  /** USD / m² */
  pricePerM2: number;
  /** Bu tutarın altında iş alınmaz (USD). 0 = yok. */
  minimumTotal: number;
  active: boolean;
}

export interface PriceTable {
  rows: PriceRow[];
  /** Tahmini aralığın ± payı (0.1 = %10). */
  spread: number;
  /** true: fiyatlar henüz müşteri tarafından girilmedi. */
  isPlaceholder: boolean;
  /** Ekranda gösterilen not (ör. "Montaj dahil, KDV hariç"). */
  note: string;
}

export const DEFAULT_PRICES: PriceTable = {
  rows: [
    { slug: "merdiven-boslugu-filesi", pricePerM2: 14, minimumTotal: 150, active: true },
    { slug: "galeri-boslugu-filesi", pricePerM2: 16, minimumTotal: 250, active: true },
    { slug: "insaat-guvenlik-filesi", pricePerM2: 8, minimumTotal: 300, active: true },
    { slug: "balkon-filesi", pricePerM2: 12, minimumTotal: 100, active: true },
    { slug: "pencere-filesi", pricePerM2: 14, minimumTotal: 60, active: true },
    { slug: "kedi-filesi", pricePerM2: 13, minimumTotal: 100, active: true },
    { slug: "guvercin-filesi", pricePerM2: 11, minimumTotal: 100, active: true },
  ],
  spread: 0.1,
  isPlaceholder: true,
  note: "Malzeme ve montaj dahil ortalama fiyattır. Kesin fiyat yerinde ölçüden sonra verilir.",
};

export interface Estimate {
  area: number;
  low: number;
  high: number;
  /** Minimum iş tutarı devreye girdi mi. */
  minimumApplied: boolean;
}

/** En × boy (metre) → m², 2 basamağa yuvarlanır. Geçersizse 0. */
export function areaFrom(width: number, height: number): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 0;
  return Math.round(width * height * 100) / 100;
}

/** 5 USD'ye yuvarlar (tahmin olduğunu belli eden yuvarlak tutarlar). */
function round5(n: number): number {
  return Math.max(5, Math.round(n / 5) * 5);
}

export function estimate(row: PriceRow, area: number, spread: number): Estimate | null {
  if (!row.active || !(area > 0) || !(row.pricePerM2 > 0) || area > 100000) return null;
  const base = row.pricePerM2 * area;
  const minimumApplied = row.minimumTotal > 0 && base < row.minimumTotal;
  const mid = minimumApplied ? row.minimumTotal : base;
  const s = Math.min(Math.max(spread, 0), 0.5);
  const low = minimumApplied ? round5(mid) : round5(mid * (1 - s));
  const high = round5(mid * (1 + s));
  return { area, low, high: Math.max(high, low), minimumApplied };
}

export function formatUsd(n: number): string {
  return `${n.toLocaleString("en-US")} $`;
}
