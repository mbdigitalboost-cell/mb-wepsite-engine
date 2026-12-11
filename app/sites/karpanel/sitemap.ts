import type { MetadataRoute } from "next";

import { buildStaticSitemap } from "@/lib/sites/static-sitemap";

/* [karpanel] /sitemap.xml — aramaya açık olanlar: tanıtım ve üyelik. Uygulamanın kendisi (/panel),
   giriş ve şifre sayfaları noindex'tir, sitemap'e GİRMEZ. */
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return buildStaticSitemap("https://www.kardayim.com", ["/", "/uye-ol"]);
}
