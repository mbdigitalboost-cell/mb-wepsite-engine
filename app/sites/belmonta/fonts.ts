import { Bodoni_Moda, Cormorant_Garamond, Jost } from "next/font/google";

/**
 * [belmonta] Marka fontları (Kasım 2026 kiti): Cormorant Garamond (başlıklar,
 * BELMONT wordmark), Jost (gövde/etiketler), Bodoni Moda (yalnız B monogram).
 * next/font/google build sırasında indirir ve SELF-HOSTED servis eder —
 * çalışma anında Google'a istek yoktur (karpanel/petra ile aynı ilke).
 * latin-ext: Türkçe karakterler (ğ, ş, İ...) için zorunlu.
 */
const serif = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-bm-serif",
  display: "swap",
});

const sans = Jost({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500"],
  variable: "--font-bm-sans",
  display: "swap",
});

const didone = Bodoni_Moda({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-bm-didone",
  display: "swap",
});

export const belmontaFontClassName = `${serif.variable} ${sans.variable} ${didone.variable}`;
