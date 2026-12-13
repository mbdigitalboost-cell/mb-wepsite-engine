import type { StoreTheme } from "@/lib/commerce/public/store-theme";

/**
 * Vitrin V2 — Taktikalp46 vurgu rengi: bordo. Turuncu (varsayılan tema)
 * yerine; OG görselleri, sipariş e-postaları ve favicon bu temanın dışında.
 */
export const theme: StoreTheme = {
  accent: "#800A2C",
  accentHover: "#9A0E36",
  accentText: "#C8243A",
  accentTextHover: "#D62B3A",
  // Koyu kırmızı küçük metinde okunmuyor: 13px ve altı tıklanmayan vurgu etiketleri gri.
  accentTextSmall: "#A3A3A3",
  accentInk: "#FFFFFF",
  accentSoft: "rgba(128, 10, 44, 0.18)",
  ctaFrom: "#800A2C",
  ctaTo: "#4D0619",
  ctaInk: "#FFFFFF",
  ctaButtonText: "#FFFFFF",
};
