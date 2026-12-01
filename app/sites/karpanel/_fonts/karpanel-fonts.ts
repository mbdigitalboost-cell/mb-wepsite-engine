import localFont from "next/font/local";

/**
 * [karpanel] Kârdayım fontları — SELF-HOSTED (next/font/local).
 *
 * Neden: 2026-12-01'e kadar bu site yazı tiplerini çalışma anında Google
 * Fonts'tan çekiyordu. Repo'nun geri kalanı (mağaza vitrini, admin paneli,
 * Petra) çoktan self-hosted'a geçmişti; Kârdayım geride kalmıştı. Dış
 * istek = ziyaretçinin IP'si üçüncü tarafa gider, sayfa yabancı bir sunucuya
 * bağımlı olur ve ilk boyama gecikir. Artık hiçbir dış istek yok.
 *
 * - Inter (gövde, 400-700): admin panelindekiyle aynı dosyalar, karpanel'e
 *   KOPYALANDI. İzolasyon kuralı gereği site klasörleri birbirinden import
 *   etmez (SITE_IZOLASYON.md §2.5), o yüzden kopya.
 * - Fraunces (yalnız marka adı `.kp-brandname`, 700): @fontsource-variable/
 *   fraunces 5.3.0'ın wght eksenli alt kümesi.
 * - Lisans: ikisi de SIL OFL 1.1 — metinler yanında (OFL-Inter.txt,
 *   OFL-Fraunces.txt).
 *
 * Yükleme deseni admin/mağaza ile aynı: her alt küme kendi unicode-range'i
 * ile ayrı bir localFont çağrısı, tarayıcı yalnız gerekeni indirir. Türkçe
 * ş/ğ/İ/Ş/Ğ latin-ext'te, ı ve â latin'de. `adjustFontFallback: false`:
 * yedek font latin-ext'in ÖNÜNE geçerse ş/ğ/İ Arial'le çizilir.
 *
 * next/font seçenekleri DERLEME anında okunur: değerler literal olmalı.
 */

const interLatin = localFont({
  src: [{ path: "./inter-latin.woff2", weight: "400 700", style: "normal" }],
  declarations: [{ prop: "unicode-range", value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
  variable: "--font-kp-latin",
  display: "swap",
  adjustFontFallback: false,
});

const interLatinExt = localFont({
  src: [{ path: "./inter-latin-ext.woff2", weight: "400 700", style: "normal" }],
  declarations: [{ prop: "unicode-range", value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
  variable: "--font-kp-latin-ext",
  display: "swap",
  adjustFontFallback: false,
});

const frauncesLatin = localFont({
  src: [{ path: "./fraunces-latin.woff2", weight: "500 700", style: "normal" }],
  declarations: [{ prop: "unicode-range", value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
  variable: "--font-kp-display-latin",
  display: "swap",
  adjustFontFallback: false,
});

const frauncesLatinExt = localFont({
  src: [{ path: "./fraunces-latin-ext.woff2", weight: "500 700", style: "normal" }],
  declarations: [{ prop: "unicode-range", value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
  variable: "--font-kp-display-latin-ext",
  display: "swap",
  adjustFontFallback: false,
});

/** Kök sarmalayıcıya verilir; CSS değişkenlerini tanımlar. */
export const karpanelFontClassName = [
  interLatin.variable,
  interLatinExt.variable,
  frauncesLatin.variable,
  frauncesLatinExt.variable,
].join(" ");
