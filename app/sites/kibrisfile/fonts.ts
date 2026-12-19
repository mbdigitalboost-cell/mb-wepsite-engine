import localFont from "next/font/local";

/**
 * [kibrisfile] Tek aile: Archivo (değişken; genişlik 100–125, kalınlık 400–850).
 * Başlıklar geniş kesimle (wdth 125) — gerilmiş file hissi; gövde normal genişlikte.
 * Yerel dosya: derlemede ve çalışma anında Google'a istek yok. latin + latin-ext
 * (Türkçe karakterler) tek dosyada. Lisans: ./fonts/OFL-Archivo.txt (SIL OFL 1.1).
 * Kaynak: github.com/google/fonts (ofl/archivo), eksenleri daraltılıp alt kümelendi.
 */
const archivo = localFont({
  src: [{ path: "./fonts/archivo-wdth100-125-wght400-850.woff2", weight: "400 850", style: "normal" }],
  variable: "--font-kf",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const kibrisfileFontClassName = archivo.variable;
