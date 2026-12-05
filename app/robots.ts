import type { MetadataRoute } from "next";
import { getCurrentSite } from "@/lib/sites/current";

/**
 * Faz 28 — robots SİTEYE GÖRE; Sitemap satırı her zaman o sitenin kendi
 * canonicalOrigin'i (önceden mağaza projesinde http://localhost:3000).
 *  - panel: her şey kapalı, sitemap yok.
 *  - store: kök açık (temiz adresler, Faz 29); sepet/ödeme/hesap/siparişlerim
 *    (kişisel sayfalar), /dashboard ve /api kapalı.
 *  - corporate: bugünkü kural (/ açık, /dashboard kapalı).
 */
export default function robots(): MetadataRoute.Robots {
  const site = getCurrentSite();

  if (site.kind === "panel") {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }

  const sitemap = `${site.canonicalOrigin}/sitemap.xml`;

  if (site.kind === "saas") {
    // 2026-12-05 — tanıtım sayfası yayına girdi, arama açıldı (kullanıcı
    // kararı: "satış sayfası yapınca Search Console'u yaparız").
    // Açık olan: tanıtım (/) ve üyelik (/uye-ol).
    // Kapalı olan: uygulamanın kendisi ve API.
    // Giriş + şifre sayfaları BİLEREK disallow edilmez: oraya sayfanın
    // kendi noindex etiketi konuldu, tarayıcının o etiketi okuyabilmesi
    // için adresin taranabilir kalması gerekir (disallow edilen sayfada
    // noindex görülmez, adres yine de aramada görünebilir).
    return {
      rules: [{ userAgent: "*", allow: "/", disallow: ["/panel", "/api/"] }],
      sitemap,
    };
  }

  if (site.kind === "store") {
    // Faz 29 — temiz adresler: mağaza sitenin kökünde.
    return {
      rules: [
        {
          userAgent: "*",
          allow: "/",
          disallow: ["/dashboard", "/api/", "/sepet", "/odeme", "/hesap", "/siparislerim"],
        },
      ],
      sitemap,
    };
  }

  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard"] }], sitemap };
}
