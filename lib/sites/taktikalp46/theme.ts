import type { StoreTheme } from "@/lib/commerce/public/store-theme";
import type { StoreCtaBandBackground } from "@/lib/commerce/public/storefront-showcase-types";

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
  // Vitrin V3 — dolu bordo kampanya kartındaki küçük alt yazı.
  ctaInkMuted: "#F0C9D2",
};

/**
 * Vitrin V3 — "Her Kydex parça kendi atölyemizde…" bandının arka planı:
 * kendi atölye fotoğraflarımız (T46-007'nin 3 görseli birleştirildi),
 * gri-koyu filtre + koyu bordo katman; metin beyaz okunur.
 */
export const ctaBandBackground: StoreCtaBandBackground = {
  webp: "/images/taktikalp46/band/t46-atolye-band.webp",
  jpg: "/images/taktikalp46/band/t46-atolye-band.jpg",
  filter: "grayscale(.6) brightness(.75) contrast(1.1)",
  // Ortadaki açık duvar parçası .80'de pembe kaldı (preview'da görüldü) → .88.
  overlay: "linear-gradient(90deg, rgba(40,3,13,.94), rgba(110,9,38,.88) 50%, rgba(40,3,13,.94))",
};
