import type { CSSProperties } from "react";

/**
 * Vitrin V2 — mağaza başına vurgu rengi teması.
 *
 * Varsayılan tema (turuncu) app/globals.css `:root` içindeki --store-* CSS
 * değişkenleridir. Kendi teması olan mağaza bunu kendi klasöründe
 * (lib/sites/<siteKey>/showcase.tsx → `theme`) tanımlar; mağaza layout'u
 * bu değerleri sarmalayıcı div'e CSS değişkeni olarak yazar. Ortak motor hiçbir
 * mağazanın rengini bilmez.
 *
 * Token anlamları:
 *  - accent: buton zemini, seçili çip, rozet zemini
 *  - accentHover: buton hover zemini
 *  - accentText: koyu zemin üstündeki vurgulu metin (fiyat, bağlantı, küçük vurgu) ve kenarlıklar
 *  - accentTextHover: vurgulu metnin hover tonu
 *  - accentTextSmall: küçük (≤13px), tıklanmayan vurgu etiketleri (koyu tonlu temada okunur kalsın diye ayrı)
 *  - accentInk: accent zemin üstündeki metin
 *  - accentSoft: hafif vurgulu zemin (bilgi kutusu, seçili satır)
 *  - ctaFrom/ctaTo: CTA bandı gradyanı; ctaInk: bant metni; ctaButtonText: banttaki siyah butonun metni
 *  - ctaInkMuted (Vitrin V3, isteğe bağlı): ctaFrom→ctaTo dolu kart üstündeki küçük ikincil metin
 */
export interface StoreTheme {
  accent: string;
  accentHover: string;
  accentText: string;
  accentTextHover: string;
  accentTextSmall: string;
  accentInk: string;
  accentSoft: string;
  ctaFrom: string;
  ctaTo: string;
  ctaInk: string;
  ctaButtonText: string;
  ctaInkMuted?: string;
}

/** Tema → layout sarmalayıcısına yazılacak CSS değişkenleri. Tema yoksa boş (globals.css varsayılanı geçerli). */
export function storeThemeStyle(theme: StoreTheme | null | undefined): CSSProperties {
  if (!theme) return {};
  return {
    "--store-accent": theme.accent,
    "--store-accent-hover": theme.accentHover,
    "--store-accent-text": theme.accentText,
    "--store-accent-text-hover": theme.accentTextHover,
    "--store-accent-text-small": theme.accentTextSmall,
    "--store-accent-ink": theme.accentInk,
    "--store-accent-soft": theme.accentSoft,
    "--store-cta-from": theme.ctaFrom,
    "--store-cta-to": theme.ctaTo,
    "--store-cta-ink": theme.ctaInk,
    "--store-cta-button-text": theme.ctaButtonText,
    ...(theme.ctaInkMuted ? { "--store-cta-ink-muted": theme.ctaInkMuted } : {}),
  } as CSSProperties;
}
