import type { MetadataRoute } from "next";

import { getOpenListings } from "@/lib/sites/belmonta/db";
import { belmontaSitemapPaths } from "@/lib/sites/belmonta/sitemap-paths";
import { buildStaticSitemap } from "@/lib/sites/static-sitemap";

/* [belmonta] /sitemap.xml — route-policy bu siteye /sites/belmonta/sitemap.xml olarak yönlendirir.
   İlan adresleri panelden yönetilen veritabanından gelir (gizli ilanlar BİLEREK yok); 5 dk'da bir yenilenir. */
export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildStaticSitemap("https://www.belmontluxuryrealestate.com", belmontaSitemapPaths(await getOpenListings()));
}
