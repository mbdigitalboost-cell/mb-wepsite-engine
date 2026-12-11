/**
 * Faz 28 — SİTE KAYDI (tek doğruluk kaynağı).
 *
 * İlke (kullanıcı, 2026-11-14): "Yaptığımız yer bir ama yapılan işler hep
 * farklı; hiçbir site birbirine bağlı kalmayacak." Tek repo + tek platform
 * Supabase'i + HER SİTE İÇİN AYRI VERCEL PROJESİ. Her Vercel projesi
 * `SITE_KEY` env'i ile hangi siteyi sunduğunu söyler; proxy.ts'teki yol
 * politikası (lib/sites/route-policy.ts), 404 / sitemap / robots ve
 * metadataBase bu kayıttan okunur. Bir sitenin domaininde başka bir sitenin
 * sayfası, markası, 404'ü, sitemap kaydı ya da API'si GÖRÜNMEZ — varsayılan
 * kapalıdır (allowlist).
 *
 * Bu dosya BİLEREK saf TypeScript'tir (import yok, "server-only" yok,
 * enum yok): proxy, sunucu bileşenleri, `node --test` birim testleri ve
 * scripts/check-site-env.mjs (prebuild) aynı dosyayı okur.
 *
 * Yeni site eklemek: docs/YENI_SITE_EKLEME.md.
 */

/**
 * "saas": platformun sattığı çok kiracılı web uygulaması (tek domain, çok
 * müşteri). Mağaza/kurumsal gibi tek müşterinin sitesi değildir; panel gibi
 * iç panel de değildir. Sayfaları app/sites/<key>/** altında durur ve
 * route-policy kökü oraya rewrite eder (mağazaların /store/<slug> modeli).
 */
export type SiteKind = "panel" | "store" | "corporate" | "saas";

export interface SiteDefinition {
  /** Vercel projesindeki SITE_KEY değeri. Küçük harf, benzersiz. */
  key: string;
  kind: SiteKind;
  displayName: string;
  /** https://… — sonda "/" YOK. sitemap, robots, canonical, metadataBase ve siteler arası 308'ler bunu kullanır. */
  canonicalOrigin: string;
  /** Yalnız kind "store": stores.slug. Mağaza /store/<storeSlug>/** altında sunulur. */
  storeSlug?: string;
  /**
   * Faz 38 — bu sitenin production'ının deploy edildiği Git dalı. Push
   * koruması (scripts/check-branch-scope.mjs) ve Vercel Ignored Build Step
   * (scripts/vercel-should-build.mjs) bunu okur. "main" dışındaki bir dal
   * (Petra: "petra-production") "ayrı soy" demektir: o dal main ile asla
   * birleştirilmez.
   */
  deployBranch: string;
  /**
   * Saglamlik 3 — bu sitenin Vercel proje adı. Vercel, GitHub'a dağıtım ortamını
   * "Production – <proje adı>" olarak bildirir; yayın sonrası check:live iş akışı
   * (.github/workflows/check-live.yml) hangi siteyi denetleyeceğini bundan bulur
   * (lib/sites/deployment-site.ts). Benzersiz olmalı.
   */
  vercelProject: string;
  /**
   * Faz 38 — bu siteyi ELE VEREN ifadeler: ad, alan adı, telefon, e-posta,
   * sosyal medya kullanıcı adı. Küçük harf yazılır; eşleştirme büyük/küçük
   * harfe ve Türkçe İ/I/ı farkına duyarsızdır, telefonlar boşluklu/boşluksuz
   * ve +90'lı biçimde de yakalanır (lib/sites/leak-tokens.ts).
   * Bir sitenin ifadeleri BAŞKA bir sitenin dosyalarında, ortak motorda ve
   * başka bir sitenin canlı sayfalarında yasaktır (scripts/check-isolation.mjs,
   * scripts/check-live-leaks.mjs). Yeni site eklerken DOLDURULMASI zorunlu.
   */
  leakTokens: readonly string[];
  /**
   * Derleme kapsamı — bu siteye ait olup BAŞKA sahipli (ortak ya da başka site)
   * bir dosyanın doğrudan ya da dolaylı (içe aktarma zinciriyle) içe aktardığı / yüklediği / adresle kullandığı dosyalar; glob deseni olabilir
   * ("**" alt klasörler dahil her şey, "*" tek yol parçası). Bunlardan biri
   * değişince main'den yayınlanan HER proje derlenir (lib/sites/build-scope.ts).
   * Yeni bir çapraz içe aktarma eklenirse tests/build-scope-imports.test.ts
   * kırılır ve yolu buraya yazmayı söyler. Yoksa boş dizi.
   */
  sharedBuildInputs: readonly string[];
  /**
   * 2026-12-05 — sitemap'e girecek SABİT herkese açık yollar ("/" ile başlar).
   * Sayfaları veritabanından değil koddan gelen siteler (saas) için; mağaza ve
   * Petra kendi üreticilerini kullanır. Ortak app/sitemap.ts hiçbir site adını
   * sabit kodlamasın diye buradan okunur (SITE_IZOLASYON.md §5).
   * Boş ya da tanımsız → o sitenin sitemap'i boş kalır.
   */
  staticSitemapPaths?: readonly string[];
  /**
   * 2026-12-07 — sayfaların durduğu yer. "sites": app/sites/<key>/** altında
   * yaşar ve proxy, sitenin kökünü oraya rewrite eder (saas'ın Faz 29 modeli;
   * lib/sites/route-policy.ts). Tanımsız: saas her zaman "sites" gibi davranır;
   * corporate'ta yalnız Petra kökte (app/(public)) yaşar — YENİ kurumsal
   * siteler "sites" yazar (docs/YENI_SITE_EKLEME.md adım 1).
   */
  appHome?: "root" | "sites";
}

export const SITES: readonly SiteDefinition[] = [
  {
    key: "panel",
    kind: "panel",
    displayName: "MB Digital Boost",
    canonicalOrigin: "https://mb-digital-boost-web-panel.vercel.app",
    deployBranch: "main",
    vercelProject: "mb-digital-boost-web-panel",
    // Panel bütün müşterileri listeler; marka taraması panelin KENDİ
    // dosyalarına uygulanmaz. Tersi uygulanır: panelin alan adı müşteri
    // sitelerinde görünmemeli (/dashboard yönlendirmeleri registry'den
    // okunur, sabit yazılmaz).
    leakTokens: ["mb-digital-boost-web-panel.vercel.app"],
    // app/auth/callback/route.ts panelin dosyası ama mağaza sitelerinde de sunulur (route-policy).
    sharedBuildInputs: ["app/auth/callback/**"],
  },
  {
    key: "taktikalp46",
    kind: "store",
    displayName: "Taktikalp46",
    canonicalOrigin: "https://www.t46store.com",
    storeSlug: "taktikalp46",
    deployBranch: "main",
    vercelProject: "taktikalp46-store",
    leakTokens: ["taktikalp", "t46store", "kydex", "0537 322 26 46", "taktikalp46@gmail.com"],
    // Ortak kod bunları doğrudan ya da dolaylı kullanıyor: lib/commerce/public/storefront-showcases.ts →
    // showcase.tsx → storefront-home.tsx / brand-assets.ts (+ görseller), lib/fonts/store-fonts.ts
    // (next/font/local) → lib/fonts/store/*.woff2, lib/commerce/public/category-fallback-images.ts →
    // /images/categories/** adresleri.
    sharedBuildInputs: ["lib/sites/taktikalp46/**", "lib/fonts/store/**", "public/images/taktikalp46/**", "public/images/categories/**", "public/images/hero/kydex-*"],
  },
  {
    // Petra'nın GERÇEK production'ı ayrı, dondurulmuş `petra-production`
    // dalından deploy edilir ve bu kodu İÇERMEZ. Bu kayıt yalnız Petra
    // ileride main'e taşındığında kullanılmak üzere; bugün hiçbir Vercel
    // projesinde SITE_KEY=petra yok, Petra production'ını etkilemez.
    key: "petra",
    kind: "corporate",
    displayName: "Petra Mühendislik",
    canonicalOrigin: "https://www.petramuhendislik.com",
    deployBranch: "petra-production",
    vercelProject: "petra-muhendislik",
    // "petraamuhendislik" (çift a): Petra'nın Instagram kullanıcı adı;
    // "petramuhendislik" ifadesi onu yakalamadığı için ayrıca yazıldı.
    leakTokens: ["petra mühendislik", "petramuhendislik", "petraamuhendislik", "petra iklimlendirme", "0535 791 11 96"],
    // Ortak kod bunları doğrudan ya da dolaylı kullanıyor: app/not-found.tsx → petra-not-found.tsx →
    // (başlık/altbilgi/menü, lib/data/petra, tema, yazı tipleri …), app/sitemap.ts → petra-sitemap.ts →
    // lib/cms/petra → lib/cms/adapters. Sayfalar (app/(public)/**) ve diğer Petra bileşenleri listede yok.
    sharedBuildInputs: [
      "components/sites/petra/**",
      "components/layout/site-header.tsx",
      "components/layout/site-footer.tsx",
      "components/navigation/desktop-nav.tsx",
      "components/navigation/mobile-nav.tsx",
      "components/navigation/mobile-sticky-cta.tsx",
      "components/ui/logo.tsx",
      "lib/cms/adapters/**",
      "lib/cms/petra/**",
      "lib/data/petra/**",
      "lib/motion/**",
      "lib/theme/petra-theme.ts",
      "lib/sites/petra-sitemap.ts",
      "app/(public)/petra-fonts.css",
      "public/fonts/petra/**",
      "public/images/petra/**",
    ],
  },
  {
    // Kârdayım (eski adıyla KârPanel) — platformun sattığı çok kiracılı kâr
    // takip SaaS'ı (docs/karpanel/prototip-v15.html; plan: Cowork
    // claude/KARPANEL_SITE_EKLEME_PLAN.md). Marka 2026-11-30'da Kârdayım'a
    // döndü (karpanel.com başkasındaydı); kod anahtarı/şema `karpanel` kalır.
    // Domain: kardayim.com (Cloudflare DNS → Vercel; www kanonik).
    // "MB Digital Boost" ürün sayfalarında bilinçli geçer (ALLOWED_EVERYWHERE).
    key: "karpanel",
    kind: "saas",
    displayName: "Kârdayım",
    canonicalOrigin: "https://www.kardayim.com",
    deployBranch: "main",
    vercelProject: "karpanel",
    // Eski marka adları da leak sayılır: başka sitelerde hiçbiri geçemez.
    leakTokens: ["kârdayim", "kardayim", "kardayim.com", "kârpanel", "karpanel", "karpanel-app.vercel.app"],
    // public/sites/karpanel/** 2026-12-10'da çıkarıldı: route-policy'nin /sites/<key> rota öneki şablonu
    // rota yoludur, dosya adresi değil. app/api/jobs/daily/route.ts diğer sitelerde de sunulur (cron, saas dışında no-op); dinamik
    // import ettiği Kârdayım dosyaları oralarda çalışmaz, o yüzden yalnız rota dosyası girdi sayılır.
    sharedBuildInputs: ["app/api/jobs/daily/route.ts"],
    // Aramaya açık olanlar: tanıtım ve üyelik. Uygulamanın kendisi (/panel),
    // giriş ve şifre sayfaları noindex, sitemap'e GİRMEZ.
    staticSitemapPaths: ["/", "/uye-ol"],
  },
  {
    // Belmont Gayrimenkul (Belmont Real Estate Investments) — Çeşme/Alaçatı
    // lüks emlak; kurumsal müşteri sitesi (plan: Cowork
    // claude/BELMONT_SITE_EKLEME_PLAN.md). Kiralık + satılık portföy,
    // FİYAT GÖSTERİLMEZ; her ilanda WhatsApp ve sahibinden linki (kullanıcı
    // kararı, 2026-12-07). Domain Cloudflare'de; www kanonik. İlk kurumsal
    // "sites" sakini: sayfalar app/sites/belmonta altında, kök oraya rewrite.
    key: "belmonta",
    kind: "corporate",
    appHome: "sites",
    displayName: "Belmont Gayrimenkul",
    canonicalOrigin: "https://www.belmontluxuryrealestate.com",
    deployBranch: "main",
    vercelProject: "belmonta-site",
    leakTokens: ["belmont", "belmontluxuryrealestate", "erencam.belmont", "belmontgayrimenkulrealestate", "0532 402 85 29", "eren çam"],
    // Ortak kod Belmonta dosyalarını kullanmıyor (2026-12-10). route-policy'nin /sites/<key> rota
    // öneki şablonu rota yoludur, dosya adresi değil (tests/build-scope-imports.test.ts istisnası).
    sharedBuildInputs: [],
    staticSitemapPaths: ["/", "/ilan/mamurbaba-dogal-tas-villa", "/ilan/pasalimani-deniz-manzarali-villa", "/ilan/alacati-gobene-modern-villa", "/ilan/alacati-koyici-tripleks-villa", "/ilan/dalyan-deniz-manzarali-villa", "/ilan/cift-cepheli-ultra-luks-villa", "/ilan/alacati-hacimemis-tas-villa", "/ilan/alacati-koyici-ultra-luks-villa", "/ilan/ciftlikkoy-deniz-manzarali-villa", "/ilan/dalyan-ultra-luks-villa", "/ilan/alacati-port-invictus-loft", "/ilan/mamurbaba-mustakil-villa", "/ilan/mamurbaba-malikane", "/ilan/alacati-butik-otel", "/ilan/jardin-eden-sifne-villa", "/ilan/mamurbaba-luks-villa-projesi", "/ilan/jardin-eden-sifne-3-1-villa", "/ilan/dalyan-terasli-deniz-manzarali-villa", "/ilan/pasalimani-ikiz-triplex-villa", "/ilan/mamurbaba-ultra-luks-mustakil-villa", "/ilan/alacati-koyici-mustakil-havuzlu-villa", "/ilan/alacati-koyici-ticari-imarli-kose-villa", "/ilan/pasalimani-denize-sifir-triplex-villa", "/ilan/alacati-esyali-deniz-manzarali-villa", "/ilan/alacati-ilica-ikiz-villa", "/ilan/pasalimani-proje-deniz-manzarali-villa", "/ilan/alacati-hacimemis-havuzlu-tas-villa", "/bolge/mamurbaba", "/bolge/ilica", "/bolge/alacati", "/bolge/boyalik", "/bolge/pasalimani", "/bolge/ciftlikkoy", "/bolge/ovacik", "/bolge/sifne", "/rehber", "/rehber/cesme-de-villa-alirken-nelere-bakilir", "/rehber/cesme-bolgeleri-hangi-bolge-size-uygun", "/rehber/cesme-de-villa-satin-alma-adimlari", "/en", "/en/listing/mamurbaba-dogal-tas-villa", "/en/listing/pasalimani-deniz-manzarali-villa", "/en/listing/alacati-gobene-modern-villa", "/en/listing/alacati-koyici-tripleks-villa", "/en/listing/dalyan-deniz-manzarali-villa", "/en/listing/cift-cepheli-ultra-luks-villa", "/en/listing/alacati-hacimemis-tas-villa", "/en/listing/alacati-koyici-ultra-luks-villa", "/en/listing/ciftlikkoy-deniz-manzarali-villa", "/en/listing/dalyan-ultra-luks-villa", "/en/listing/alacati-port-invictus-loft", "/en/listing/mamurbaba-mustakil-villa", "/en/listing/mamurbaba-malikane", "/en/listing/alacati-butik-otel", "/en/listing/jardin-eden-sifne-villa", "/en/listing/mamurbaba-luks-villa-projesi", "/en/listing/jardin-eden-sifne-3-1-villa", "/en/listing/dalyan-terasli-deniz-manzarali-villa", "/en/listing/pasalimani-ikiz-triplex-villa", "/en/listing/mamurbaba-ultra-luks-mustakil-villa", "/en/listing/alacati-koyici-mustakil-havuzlu-villa", "/en/listing/alacati-koyici-ticari-imarli-kose-villa", "/en/listing/pasalimani-denize-sifir-triplex-villa", "/en/listing/alacati-esyali-deniz-manzarali-villa", "/en/listing/alacati-ilica-ikiz-villa", "/en/listing/pasalimani-proje-deniz-manzarali-villa", "/en/listing/alacati-hacimemis-havuzlu-tas-villa", "/en/regions/mamurbaba", "/en/regions/ilica", "/en/regions/alacati", "/en/regions/boyalik", "/en/regions/pasalimani", "/en/regions/ciftlikkoy", "/en/regions/ovacik", "/en/regions/sifne", "/en/guides", "/en/guides/buying-a-villa-in-cesme", "/en/guides/cesme-areas-compared"],
  },
];

/**
 * Faz 38 — ajans imzası: her sitenin altbilgisinde yer alabilen "MB Digital
 * Boost" yazısı ve ajansın Instagram adı sızıntı SAYILMAZ. Bir sitenin
 * leakTokens'ına yanlışlıkla bunlardan biri yazılsa bile taramalar yok sayar.
 */
export const ALLOWED_EVERYWHERE: readonly string[] = ["mb digital boost", "mbdigitalboost"];

/** Faz 38 — hiçbir site dalına ait olmayan, ortak motorun geliştirildiği dal. */
export const SHARED_BRANCH = "main";

export const PANEL_SITE_KEY = "panel";

/**
 * GEÇİŞ DÖNEMİ: Faz 28 öncesi deploy'larda SITE_KEY yoktu; panel
 * PANEL_ONLY_MODE=true ile, mağaza ise "PANEL_ONLY_MODE değil" ile
 * anlaşılıyordu. SITE_KEY yoksa bu varsayılanlar kullanılır. Vercel'de
 * build zaten SITE_KEY'siz DURUR (scripts/check-site-env.mjs); bu yedek
 * yalnız yerel geliştirme içindir ve tüm projeler SITE_KEY aldıktan sonra
 * PANEL_ONLY_MODE ile birlikte kaldırılabilir.
 */
export const LEGACY_DEFAULT_SITE_KEY = "taktikalp46";

export function findSite(key: string | undefined | null): SiteDefinition | undefined {
  if (!key) return undefined;
  const normalized = key.trim().toLowerCase();
  return SITES.find((site) => site.key === normalized);
}

export function findStoreSiteBySlug(storeSlug: string): SiteDefinition | undefined {
  return SITES.find((site) => site.kind === "store" && site.storeSlug === storeSlug);
}

export function getPanelSite(): SiteDefinition {
  const panel = findSite(PANEL_SITE_KEY);
  if (!panel) throw new Error("[sites] registry has no panel site");
  return panel;
}

export interface SiteResolution {
  site: SiteDefinition;
  /** true: SITE_KEY ile açıkça seçildi. false: geçiş dönemi yedeği (PANEL_ONLY_MODE / varsayılan). */
  explicit: boolean;
}

/**
 * SITE_KEY → kayıt. Bilinmeyen bir SITE_KEY yedeğe DÜŞMEZ, hata fırlatır:
 * yanlış yazılmış bir anahtarın sessizce başka bir siteyi sunması, bu
 * fazın önlemek istediği hatanın ta kendisi.
 */
export function resolveSite(input: { siteKey?: string | null; panelOnlyMode?: boolean }): SiteResolution {
  const rawKey = input.siteKey?.trim();
  if (rawKey) {
    const site = findSite(rawKey);
    if (!site) {
      throw new Error(`[sites] SITE_KEY="${rawKey}" registry'de yok (lib/sites/registry.ts). Geçerli anahtarlar: ${SITES.map((s) => s.key).join(", ")}`);
    }
    return { site, explicit: true };
  }
  const fallbackKey = input.panelOnlyMode ? PANEL_SITE_KEY : LEGACY_DEFAULT_SITE_KEY;
  const site = findSite(fallbackKey);
  if (!site) throw new Error(`[sites] legacy fallback site "${fallbackKey}" missing from registry`);
  return { site, explicit: false };
}

/** "https://x.com/" → "https://x.com" (karşılaştırma ve birleştirme için). */
export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, "");
}

/** Mağaza sitesinin kendi kök yolu: "/store/<slug>". Mağaza değilse null. */
export function storeBasePath(site: SiteDefinition): string | null {
  return site.kind === "store" && site.storeSlug ? `/store/${site.storeSlug}` : null;
}
