import type { StorefrontShowcase } from "@/lib/commerce/public/storefront-showcase-types";
import { brandFallback } from "@/lib/sites/taktikalp46/brand-assets";
import { StorefrontHome } from "@/lib/sites/taktikalp46/storefront-home";
import { ctaBandBackground, theme } from "@/lib/sites/taktikalp46/theme";

/** Taktikalp46 mağazasının vitrini — ortak motor bunu storefront-showcases.ts kaydından okur. */
export const showcase: StorefrontShowcase = {
  storeSlug: "taktikalp46",
  Home: StorefrontHome,
  brandFallback,
  theme,
  ctaBandBackground,
  campaignBanners: true,
  // Atölye bandının butonu ürünlere götürür (Instagram'a giden yol ana sayfanın altındaki ızgarada).
  ctaBandLink: { label: "Ürünleri İncele →", path: "/kategoriler" },
};
