import localFont from "next/font/local";

/**
 * [belmonta] Marka fontları (Kasım 2026 kiti): Cormorant Garamond (başlıklar,
 * BELMONT wordmark), Jost (gövde/etiketler), Bodoni Moda (yalnız B monogram).
 *
 * Yerel dosyalar (2026-12-10): next/font/google derleme sırasında Google'dan
 * indiriyordu; Next her projede bütün app/ rotalarını derlediği için Google'a
 * ulaşılamayınca mağaza ve Kârdayım production derlemeleri de kırılıyordu. Dosyalar
 * artık bu klasörde: ./fonts/*.woff2 (lisanslar: ./fonts/OFL-*.txt, SIL Open Font
 * License 1.1). Kaynak: github.com/google/fonts (ofl/jost, ofl/cormorantgaramond,
 * ofl/bodonimoda) — Google Fonts'un sunduğu sürümlerle aynı (Jost 3.710, Cormorant
 * Garamond 4.001, Bodoni Moda 2.005). Önceki ayarlarla eşleşecek şekilde üretildi:
 *  - latin + latin-ext (Türkçe karakterler ğ, ş, İ... için zorunlu) tek dosyada;
 *  - Cormorant Garamond: değişken wght 400–600, normal + italik;
 *  - Jost: değişken wght 300–500;
 *  - Bodoni Moda: yalnız latin, wght 600, opsz 11 (Google'ın sunduğu "11pt SemiBold").
 * Çalışma anında da derlemede de Google'a istek yoktur.
 */
const serif = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-latin-latin-ext-wght-400-600.woff2", weight: "400 600", style: "normal" },
    { path: "./fonts/cormorant-garamond-italic-latin-latin-ext-wght-400-600.woff2", weight: "400 600", style: "italic" },
  ],
  variable: "--font-bm-serif",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

const sans = localFont({
  src: [{ path: "./fonts/jost-latin-latin-ext-wght-300-500.woff2", weight: "300 500", style: "normal" }],
  variable: "--font-bm-sans",
  display: "swap",
  adjustFontFallback: "Arial",
});

const didone = localFont({
  src: [{ path: "./fonts/bodoni-moda-latin-600.woff2", weight: "600", style: "normal" }],
  variable: "--font-bm-didone",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

export const belmontaFontClassName = `${serif.variable} ${sans.variable} ${didone.variable}`;
