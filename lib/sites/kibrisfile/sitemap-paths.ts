import { SERVICES } from "./services.ts";

/* [kibrisfile] Herkese açık sayfaların sitemap adresleri — hizmet listesinden türetilir. */
export function kibrisfileSitemapPaths(): string[] {
  return ["/", ...SERVICES.map((s) => `/hizmet/${s.slug}`)];
}
