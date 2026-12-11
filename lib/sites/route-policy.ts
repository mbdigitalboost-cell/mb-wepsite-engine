/**
 * Faz 28 — YOL POLİTİKASI: VARSAYILAN KAPALI.
 *
 * proxy.ts kararı burada verir, sadece uygular. Saf fonksiyon (import yalnız
 * registry; Next/Supabase yok) → tests/route-policy.test.ts ile matris
 * halinde sabitlenir. Bir sitenin domaininde yalnız O sitenin rotaları,
 * O sitenin sahip olduğu API'ler ve ortak statik dosyalar açıktır; geri
 * kalan her şey ya o sitenin markalı 404'üne düşer ya da (admin yolları,
 * başka sitenin mağazası) sahibi olan sitenin domainine 308 ile gider.
 *
 * Faz 11 notu (bkz. proxy.ts): bu kararlar next.config.ts redirects()'e
 * TAŞINMAMALI — o katman proxy'den ÖNCE ve site-kör çalışır.
 */
import { findStoreSiteBySlug, getPanelSite, storeBasePath, type SiteDefinition, type SiteKind } from "./registry.ts";
import { cleanToInternal, internalToClean, isCleanStorePath } from "./store-paths.ts";

export type RouteDecision =
  | { type: "next" }
  /** status 307: aynı site içi yönlendirme (bugünkü / davranışları); 308: kalıcı, siteler arası. */
  | { type: "redirect"; target: string; status: 307 | 308 }
  | { type: "rewrite"; target: string }
  /** HTTP 404. `rewriteTo`: o sitenin markalı 404'ünü üreten iç yol. */
  | { type: "notFound"; rewriteTo: string };

/** Her sitede açık: Next içi dosyalar, public/ statikleri, robots/sitemap, ikonlar. */
const SHARED_PREFIXES = ["/_next", "/_vercel", "/.well-known", "/images", "/fonts", "/videos"];
const SHARED_EXACT = new Set(["/robots.txt", "/sitemap.xml", "/favicon.ico", "/icon.png", "/apple-icon.png"]);

/** Yalnız panelde çalışan admin yolları; başka sitede panele 308. */
const ADMIN_PREFIXES = ["/dashboard", "/login", "/mfa-challenge", "/auth/set-password"];

/**
 * /api envanteri (app/api/**) — her route'un sahibi. Listede olmayan bir
 * /api yolu hiçbir sitede açılmaz (yeni bir API eklerken buraya satır ekle;
 * tests/route-policy.test.ts bunu app/api ile karşılaştırır).
 *
 *  - webhooks/basit-kargo, webhooks/iyzico: mağazayı imza/secret'tan çözer;
 *    admin "Kargo"/"Ödeme" ayarları webhook adresini panel domaininden
 *    gösterir (store-*-integration.ts → publicEnv.siteUrl) → panel + mağaza.
 *  - payments/iyzico/callback: ödeme, müşterinin alışveriş yaptığı host'a
 *    döner (resolveRequestBaseUrl) → yalnız mağaza.
 *  - health/supabase: iç teşhis → yalnız panel.
 *  - forms/discovery-request: Petra keşif formu → yalnız Petra (2026-12-07:
 *    ikinci kurumsal site (belmonta) eklenirken "corporate" türünden "petra"
 *    anahtarına daraltıldı; handler Petra'nın veritabanına yazar, başka bir
 *    kurumsal sitede açılması sızıntı olur).
 *  - revalidate: panelin kurumsal sitelere attığı imzalı POST'un alıcısı
 *    (lib/cms/dashboard/trigger-revalidation.ts) → bugün yalnız Petra
 *    (CMS'i olan tek kurumsal site; belmonta v1 statik).
 *
 * Değerler site TÜRÜ ("store") ya da site ANAHTARI ("petra") olabilir;
 * eşleşme ikisine de bakar (apiOwnersAllow).
 */
export const API_ROUTE_OWNERS: Record<string, readonly string[]> = {
  "/api/webhooks/basit-kargo": ["panel", "store"],
  "/api/webhooks/iyzico": ["panel", "store"],
  "/api/payments/iyzico/callback": ["store"],
  "/api/health/supabase": ["panel"],
  "/api/forms/discovery-request": ["petra"],
  "/api/revalidate": ["petra"],
  // webhooks/shopify: saas uygulamasının sipariş webhook'u; mağazayı
  // X-Shopify-Shop-Domain + kayıtlı secret'tan çözer → yalnız saas.
  "/api/webhooks/shopify": ["saas"],
  // webhooks/kargo: saas uygulamasının Basit Kargo durum webhook'u
  // (?secret= ile tenant çözülür; mağaza motorundaki basit-kargo'dan ayrı).
  "/api/webhooks/kargo": ["saas"],
  // jobs/daily: vercel.json cron'u HER projede kurulduğundan route her
  // sitede açılır; handler saas dışında no-op 200 döner (dosyanın sahibi
  // karpanel — ownership haritasına bakın).
  "/api/jobs/daily": ["panel", "store", "corporate", "saas"],
  // jobs/report: MB tarafındaki rapor üreticisinin teslim ucu (secret'lı)
  "/api/jobs/report": ["saas"],
};

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function isSharedPath(pathname: string): boolean {
  return SHARED_EXACT.has(pathname) || SHARED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

function isAdminPath(pathname: string): boolean {
  return ADMIN_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

function apiOwners(pathname: string): readonly string[] | null {
  for (const [route, owners] of Object.entries(API_ROUTE_OWNERS)) {
    if (matchesPrefix(pathname, route)) return owners;
  }
  return null;
}

/** Sahip listesi tür ("store") ya da anahtar ("petra") taşıyabilir. */
function apiOwnersAllow(owners: readonly string[], site: SiteDefinition): boolean {
  return owners.includes(site.kind) || owners.includes(site.key);
}

/** /store/<slug>/... → slug (yoksa null). */
function storeSlugOf(pathname: string): string | null {
  if (!matchesPrefix(pathname, "/store")) return null;
  const slug = pathname.split("/")[2];
  return slug ? slug : null;
}

/**
 * app/sites/<key> altında yaşayan sitenin iç kök yolu. saas her zaman;
 * kurumsal yalnız registry'de appHome: "sites" yazıyorsa (2026-12-07,
 * belmonta ile geldi — kök app/(public) Petra'nındır, yeni kurumsal
 * siteler kendi klasöründen sunulur).
 */
function sitesDirBasePath(site: SiteDefinition): string | null {
  return site.kind === "saas" || site.appHome === "sites" ? `/sites/${site.key}` : null;
}

/** Bir sitenin markalı 404'ünü üreten iç yol. Mağaza: kendi segmentindeki catch-all (app/store/[storeSlug]/[...unknownPath]); app/sites sakinleri: app/sites/<key>/[...unknownPath]. */
export function notFoundRewriteFor(site: SiteDefinition): string {
  const base = storeBasePath(site) ?? sitesDirBasePath(site);
  return base ? `${base}/__404` : "/__404";
}

function notFound(site: SiteDefinition): RouteDecision {
  return { type: "notFound", rewriteTo: notFoundRewriteFor(site) };
}

function crossSite(origin: string, pathname: string): RouteDecision {
  return { type: "redirect", target: `${origin}${pathname}`, status: 308 };
}

export function decideRoute({ site, pathname }: { site: SiteDefinition; pathname: string }): RouteDecision {
  // app/sites sakinleri kendi sitemap'ini sunar: adresler sitenin klasöründe durur (2026-12-11).
  const ownSitemapBase = sitesDirBasePath(site);
  if (pathname === "/sitemap.xml" && ownSitemapBase) return { type: "rewrite", target: `${ownSitemapBase}/sitemap.xml` };

  if (isSharedPath(pathname)) return { type: "next" };

  if (matchesPrefix(pathname, "/api")) {
    const owners = apiOwners(pathname);
    return owners && apiOwnersAllow(owners, site) ? { type: "next" } : notFound(site);
  }

  if (site.kind === "panel") {
    if (isAdminPath(pathname) || matchesPrefix(pathname, "/auth")) return { type: "next" };
    const slug = storeSlugOf(pathname);
    if (slug !== null || pathname === "/store") {
      const owner = slug ? findStoreSiteBySlug(slug) : undefined;
      // Faz 29 — doğrudan mağazanın TEMİZ adresine (tek 308, zincir yok).
      const clean = owner && slug ? internalToClean(slug, pathname) : null;
      return owner && clean ? crossSite(owner.canonicalOrigin, clean) : notFound(site);
    }
    // Bugünkü PANEL_ONLY_MODE davranışı: kök dahil her şey /login.
    return { type: "redirect", target: "/login", status: 307 };
  }

  if (isAdminPath(pathname)) return crossSite(getPanelSite().canonicalOrigin, pathname);

  if (site.kind === "store") {
    const base = storeBasePath(site);
    if (!base || !site.storeSlug) return notFound(site);
    // Faz 29 — TEMİZ ADRESLER: ziyaretçi /urun/x görür, içeride
    // /store/<slug>/urun/x render edilir (lib/sites/store-paths.ts).
    if (isCleanStorePath(pathname)) return { type: "rewrite", target: cleanToInternal(site.storeSlug, pathname) };
    // Eski /store/<kendi slug'ı>/... adresleri (yer imleri, Google, paylaşılmış linkler) → temiz adrese kalıcı.
    const clean = internalToClean(site.storeSlug, pathname);
    if (clean) return { type: "redirect", target: clean, status: 308 };
    // Müşteri şifre sıfırlama e-postası buraya döner
    // (app/store/[storeSlug]/hesap/sifremi-unuttum/actions.ts → /auth/callback?next=/hesap/sifre-guncelle).
    if (pathname === "/auth/callback") return { type: "next" };
    return notFound(site);
  }

  // app/sites sakinleri: saas + appHome "sites" olan kurumsal (ör. belmonta).
  const sitesBase = sitesDirBasePath(site);
  if (sitesBase) {
    // Başka sitelerin mağazaları ve kökteki kurumsal/mağaza segmentleri kapalı.
    if (matchesPrefix(pathname, "/store")) return notFound(site);
    // İç adres doğrudan gelirse (yer imi, kopyalanan link) → temiz adrese kalıcı.
    if (matchesPrefix(pathname, sitesBase)) {
      const clean = pathname.slice(sitesBase.length) || "/";
      return { type: "redirect", target: clean, status: 308 };
    }
    // Başka bir app/sites sakininin iç adresi bu domainde görünmez.
    if (matchesPrefix(pathname, "/sites")) return notFound(site);
    // Temiz adres → app/sites/<key> altındaki iç route (mağazaların Faz 29 modeli).
    return { type: "rewrite", target: pathname === "/" ? sitesBase : `${sitesBase}${pathname}` };
  }

  // corporate (kökte yaşayan — bugün yalnız Petra): kendi kök rotaları açık;
  // başka sitelerin mağazaları kapalı.
  if (matchesPrefix(pathname, "/store")) return notFound(site);
  return { type: "next" };
}
