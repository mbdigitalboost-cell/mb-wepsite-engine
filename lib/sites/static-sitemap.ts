import type { MetadataRoute } from "next";

/**
 * Sabit yollardan sitemap üretir — sayfaları veritabanından değil koddan
 * gelen siteler için (sitenin kendi sitemap.ts dosyası verir).
 *
 * Ortak motordur: hiçbir sitenin adını, yolunu ya da domainini bilmez;
 * ne üreteceğini yalnız kendisine verilen değerlerden öğrenir
 * (SITE_IZOLASYON.md §5).
 */
export function buildStaticSitemap(
  canonicalOrigin: string,
  paths: readonly string[],
): MetadataRoute.Sitemap {
  const origin = canonicalOrigin.replace(/\/+$/, "");
  return paths.map((path) => {
    const clean = path.startsWith("/") ? path : `/${path}`;
    const isRoot = clean === "/";
    return {
      url: `${origin}${clean}`,
      changeFrequency: isRoot ? ("weekly" as const) : ("monthly" as const),
      priority: isRoot ? 1 : 0.8,
    };
  });
}
