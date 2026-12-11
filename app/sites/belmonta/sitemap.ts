import type { MetadataRoute } from "next";

import { belmontaSitemapPaths } from "@/lib/sites/belmonta/sitemap-paths";
import { buildStaticSitemap } from "@/lib/sites/static-sitemap";

/* [belmonta] /sitemap.xml — route-policy bu siteye /sites/belmonta/sitemap.xml olarak yönlendirir. */
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return buildStaticSitemap("https://www.belmontluxuryrealestate.com", belmontaSitemapPaths());
}
