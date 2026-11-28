import localFont from "next/font/local";

/**
 * Admin Yenileme Faz 1 — panel fontu: Inter (variable, 400–700), self-hosted.
 *
 * - Yalnız `/dashboard` ağacında yüklenir (app/dashboard/layout.tsx); mağaza
 *   vitrini ve kurumsal siteler bu dosyaları hiç indirmez.
 * - `next/font/local`: derleme ve çalışma anında dış istek yok
 *   (`next/font/google` kullanılmaz — bkz. lib/fonts/store-fonts.ts'teki gerekçe).
 * - Dosyalar: `inter-latin.woff2` ve `inter-latin-ext.woff2` (Türkçe ş/ğ/İ/Ş/Ğ
 *   latin-ext'te; ı latin'de). Kaynak: Inter 4 değişken font, Google Fonts'un
 *   OFL dağıtımının alt kümeleri (@fontsource-variable/inter 5.3.0 paketinden
 *   birebir kopya). Lisans: SIL OFL 1.1 — metni yanında: `OFL-Inter.txt`.
 * - Yükleme deseni mağaza fontlarıyla aynı: her alt küme kendi
 *   `unicode-range`'iyle ayrı bir `localFont` çağrısı; tarayıcı yalnız gereken
 *   dosyayı indirir. İki yüz `admin-theme.css`'te tek yığında birleşir
 *   (latin, latin-ext, Arial). `adjustFontFallback` kapalıdır ki değişkenler
 *   yalnız font adını taşısın ve yedek font latin-ext'in ÖNÜNE geçmesin
 *   (geçerse ş/ğ/İ Arial'le çizilir).
 *
 * next/font seçenekleri derleme anında okunur: değerler LİTERAL olmalıdır.
 */
const interLatin = localFont({
  src: [{ path: "./inter-latin.woff2", weight: "400 700", style: "normal" }],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
  variable: "--font-admin-latin",
  display: "swap",
  adjustFontFallback: false,
});

const interLatinExt = localFont({
  src: [{ path: "./inter-latin-ext.woff2", weight: "400 700", style: "normal" }],
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
  variable: "--font-admin-latin-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

/** Panel kökündeki sarmalayıcıya verilir: iki yüzün CSS değişkenlerini tanımlar. */
export const adminFontClassName = `${interLatin.variable} ${interLatinExt.variable}`;
