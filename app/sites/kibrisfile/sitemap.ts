import type { MetadataRoute } from "next";

import { KF_ORIGIN } from "@/lib/sites/kibrisfile/brand";
import { kibrisfileSitemapPaths } from "@/lib/sites/kibrisfile/sitemap-paths";
import { buildStaticSitemap } from "@/lib/sites/static-sitemap";

/* [kibrisfile] /sitemap.xml — route-policy bu siteye /sites/kibrisfile/sitemap.xml olarak yönlendirir. */
export default function sitemap(): MetadataRoute.Sitemap {
  return buildStaticSitemap(KF_ORIGIN, kibrisfileSitemapPaths());
}
