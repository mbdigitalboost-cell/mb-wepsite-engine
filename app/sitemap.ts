import type { MetadataRoute } from "next";
import { getCurrentSite } from "@/lib/sites/current";
import { buildPetraSitemap } from "@/lib/sites/petra-sitemap";
import { buildStoreSitemap } from "@/lib/sites/store-sitemap";
import { getStoreSitemapRecords } from "@/lib/commerce/public/sitemap-data";

/**
 * Faz 28 — sitemap SİTEYE GÖRE (önceden her deploy'da Petra rotaları,
 * mağaza projesinde hepsi http://localhost:3000/...).
 *  - store: DB'den mağaza ana sayfası, /kategoriler, aktif kategoriler,
 *    aktif ürünler, ürünü olan markalar (lib/sites/store-sitemap.ts).
 *  - corporate (petra): bugünkü üretici aynen, canonicalOrigin ile.
 *  - panel: boş (indekslenecek sayfası yok; robots her şeyi kapatır).
 *  - app/sites sakinleri (saas, belmonta): KENDİ sitemap.ts dosyasını sunar
 *    (route-policy /sitemap.xml'i /sites/<key>/sitemap.xml'e yönlendirir); adresler
 *    sitenin klasöründe durur, ortak dosyaya yeni ilan/sayfa eklenmez (2026-12-11).
 * Her istekte üretilir (önbellek yok): yeni ürün ve adres (slug) değişikliği
 * sitemap'e redeploy beklemeden girer. Panel ayrı bir Vercel projesi olduğu
 * için mağaza projesinin önbelleğini panelden temizleyemeyiz; zamana bağlı
 * bir önbellek (ISR) ise ilk istekte eski kopyayı verir ve günde bir gelen
 * tarayıcı hep önceki görüntüyü görürdü.
 */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getCurrentSite();

  if (site.kind === "store" && site.storeSlug) {
    // Veri okunamazsa (ör. env'siz yerel build) sitemap yine üretilir —
    // ana sayfa + /kategoriler — ve bir sonraki istek veriyi yeniden dener.
    const records = await getStoreSitemapRecords(site.storeSlug).catch((error: unknown) => {
      console.error("[sitemap] store records unavailable:", error instanceof Error ? error.message : error);
      return null;
    });
    return buildStoreSitemap({
      canonicalOrigin: site.canonicalOrigin,
      storeSlug: site.storeSlug,
      categories: records?.categories ?? [],
      products: records?.products ?? [],
      brands: records?.brands ?? [],
      legalPaths: records?.legalPaths ?? [],
    });
  }

  if (site.kind === "corporate" && site.key === "petra") return buildPetraSitemap(site.canonicalOrigin);

  return [];
}
