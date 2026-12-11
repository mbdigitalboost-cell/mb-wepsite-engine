import { GUIDES_EN, GUIDES_TR } from "./guides.ts";
import { LISTINGS } from "./listings.ts";
import { REGIONS } from "./regions.ts";

/* [belmonta] Herkese açık sayfaların sitemap adresleri — ilan, bölge ve rehber listelerinden TÜRETİLİR.
   Yeni ilan eklemek (listings.ts) sitemap'i kendiliğinden günceller; ortak dosyaya dokunmak gerekmez.
   Gizli portföy (gizli-ilanlar.ts) BİLEREK okunmaz: gizli ilanlar sitemap'e girmez. */
export function belmontaSitemapPaths(): string[] {
  return [
    "/",
    ...LISTINGS.map((l) => `/ilan/${l.slug}`),
    ...REGIONS.map((r) => `/bolge/${r.slug}`),
    "/rehber",
    ...GUIDES_TR.map((g) => `/rehber/${g.slug}`),
    "/en",
    ...LISTINGS.map((l) => `/en/listing/${l.slug}`),
    ...REGIONS.map((r) => `/en/regions/${r.en.enSlug}`),
    "/en/guides",
    ...GUIDES_EN.map((g) => `/en/guides/${g.slug}`),
  ];
}
