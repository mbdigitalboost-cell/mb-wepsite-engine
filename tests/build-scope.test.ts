import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { DAILY_SAFETY_BUILD_SECONDS, NON_BUILD_PATTERNS, changedFilesAffectSite, matchesRepoPattern, sharedBuildInputPatterns, shouldBuild } from "../lib/sites/build-scope.ts";
import { ownerOf } from "../lib/sites/ownership.ts";
import { SITES } from "../lib/sites/registry.ts";

/** Faz 38 — Vercel Ignored Build Step: her proje yalnız kendi sitesinin dallarını derler. */

const MATRIX: Array<[siteKey: string, ref: string, build: boolean]> = [
  // main'den yayınlanan projeler
  ["taktikalp46", "main", true],
  ["panel", "main", true],
  ["taktikalp46", "faz-38-izolasyon", true],
  ["panel", "faz-38-izolasyon", true],
  ["taktikalp46", "shared-fiyat", true],
  ["taktikalp46", "taktikalp46-kampanya", true],
  ["panel", "taktikalp46-kampanya", false],
  ["taktikalp46", "panel-rapor", false],
  ["panel", "panel-rapor", true],
  // Petra dalları mağaza ve panelde ASLA derlenmez
  ["taktikalp46", "petra-production", false],
  ["taktikalp46", "petra-seo", false],
  ["panel", "petra-production", false],
  ["panel", "petra-seo", false],
  // Petra projesi yalnız kendi soyunu derler
  ["petra", "petra-production", true],
  ["petra", "petra-seo", true],
  ["petra", "main", false],
  ["petra", "faz-38-izolasyon", false],
  ["petra", "taktikalp46-kampanya", false],
  // belmonta (kurumsal, main'den): kendi dalları yalnız kendi projesinde
  ["belmonta", "main", true],
  ["belmonta", "belmonta-hero", true],
  ["belmonta", "shared-fiyat", true],
  ["panel", "belmonta-hero", false],
  ["taktikalp46", "belmonta-hero", false],
  ["belmonta", "taktikalp46-kampanya", false],
  ["belmonta", "petra-production", false],
  // kibrisfile (kurumsal, main'den)
  ["kibrisfile", "main", true],
  ["kibrisfile", "kibrisfile-hesaplayici", true],
  ["belmonta", "kibrisfile-hesaplayici", false],
  ["kibrisfile", "belmonta-hero", false],
  ["kibrisfile", "petra-production", false],
  // adı kurala uymayan dal: hiçbir projede derlenmez
  ["taktikalp46", "font-local", false],
  ["panel", "deneme", false],
  ["petra", "deneme", false],
];

test("dal × proje matrisi", () => {
  for (const [siteKey, ref, build] of MATRIX) {
    assert.equal(shouldBuild({ siteKey, ref }).build, build, `${siteKey} @ ${ref}: ${shouldBuild({ siteKey, ref }).reason}`);
  }
});

test("her sitenin production dalı kendi projesinde derlenir; bir dal en az bir projede atlanıyorsa nedeni yazılıdır", () => {
  for (const site of SITES) {
    assert.equal(shouldBuild({ siteKey: site.key, ref: site.deployBranch }).build, true, site.key);
    assert.ok(shouldBuild({ siteKey: site.key, ref: "rastgele" }).reason.length > 10);
  }
});

test("SITE_KEY yok/bilinmiyor ya da dal bilgisi yok → derle (check-site-env açıklayıcı hatayla durdurur)", () => {
  assert.equal(shouldBuild({ siteKey: undefined, ref: "main" }).build, true);
  assert.equal(shouldBuild({ siteKey: "yok", ref: "main" }).build, true);
  assert.equal(shouldBuild({ siteKey: "taktikalp46", ref: undefined }).build, true);
  assert.equal(shouldBuild({ siteKey: " Taktikalp46 ", ref: " main " }).build, true);
});

test("betik: Vercel sözleşmesi — çıkış 1 derle, çıkış 0 atla", () => {
  const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "scripts", "vercel-should-build.mjs");
  const run = (siteKey: string, ref: string) =>
    spawnSync(process.execPath, ["--no-warnings", script], { encoding: "utf8", env: { ...process.env, SITE_KEY: siteKey, VERCEL_GIT_COMMIT_REF: ref } });
  const build = run("taktikalp46", "main");
  assert.equal(build.status, 1);
  assert.match(build.stdout, /DERLE/);
  const skip = run("taktikalp46", "petra-seo");
  assert.equal(skip.status, 0);
  assert.match(skip.stdout, /ATLA/);
  assert.equal(run("panel", "petra-production").status, 0);
  assert.equal(run("petra", "petra-production").status, 1);
});

/**
 * Derleme kapsamı — "değişen dosyalar bu siteyi etkiliyor mu?" (changedFilesAffectSite).
 * Yanlış ATLA canlı siteyi sessizce eski bırakır; şüphede karar DERLE'dir.
 */

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const MAIN_SITES = ["panel", "taktikalp46", "karpanel"];

/** Yolun gerçekten var olduğunu ve haritanın beklenen sahibi verdiğini doğrular (varsayım değil). */
function real(owner: string, file: string): string {
  assert.ok(existsSync(path.join(REPO_ROOT, file)), `${file} repoda yok`);
  assert.equal(ownerOf(file), owner, `${file} sahibi ${owner} olmalı`);
  return file;
}

function decisions(files: readonly string[] | null): Record<string, boolean> {
  return Object.fromEntries(MAIN_SITES.map((siteKey) => [siteKey, changedFilesAffectSite({ siteKey, files }).build]));
}

const KARPANEL_FILES = [
  real("karpanel", "app/sites/karpanel/page.tsx"),
  real("karpanel", "lib/sites/karpanel/auth.ts"),
  real("karpanel", "app/api/webhooks/shopify/route.ts"), // açık karpanel kuralı
];
const PANEL_FILES = [
  real("panel", "app/dashboard/admin-theme.css"),
  real("panel", "components/dashboard/pending-submit-button.tsx"),
  real("panel", "app/(auth)/login/page.tsx"),
];
const TAKTIKALP_FILES = [
  real("taktikalp46", "public/images/taktikalp46/taktikalp46-logo.png"),
  real("taktikalp46", "public/images/taktikalp46/hero/t46-hero-desktop.jpg"),
  real("taktikalp46", "lib/sites/taktikalp46/storefront-home.tsx"),
];
const SHARED_FILES = [
  real("shared", "lib/commerce/cart-refresh.ts"),
  real("shared", "lib/commerce/public/branding.ts"),
  real("shared", "components/ui/button.tsx"),
  real("shared", "app/layout.tsx"),
  real("shared", "package.json"),
  real("shared", "proxy.ts"),
  real("shared", "scripts/check-isolation.mjs"),
  real("shared", "lib/sites/registry.ts"),
];

test("yalnız karpanel dosyası → karpanel DERLE; panel ve taktikalp46 ATLA", () => {
  for (const file of KARPANEL_FILES) {
    assert.deepEqual(decisions([file]), { panel: false, taktikalp46: false, karpanel: true }, file);
  }
  assert.deepEqual(decisions(KARPANEL_FILES), { panel: false, taktikalp46: false, karpanel: true });
});

test("yalnız panel dosyası → panel DERLE; taktikalp46 ve karpanel ATLA", () => {
  for (const file of PANEL_FILES) {
    assert.deepEqual(decisions([file]), { panel: true, taktikalp46: false, karpanel: false }, file);
  }
});

test("taktikalp46 dosyaları: ortak kod hepsini doğrudan/dolaylı kullandığı için taktikalp46 dosyası da hepsini DERLETİR", () => {
  // Haritadaki taktikalp46 dosyalarının (kod, görsel, yazı tipi) hepsi registry sharedBuildInputs ile
  // kapsanır; yalnız supabase migration'ları (NON_BUILD) kapsam dışıdır → onlar hepsini ATLATIR.
  for (const file of TAKTIKALP_FILES) {
    assert.deepEqual(decisions([file]), { panel: true, taktikalp46: true, karpanel: true }, file);
  }
});

test("yalnız app/store/** → haritaya göre ORTAK (taktikalp46'ya atanmamış) → hepsi DERLE", () => {
  // Haritada app/store/** için kural yok; ownerOf "shared" verir. Bu yüzden mağaza
  // sayfası değişince panel ve karpanel de derlenir (yanlış ATLA olmasın diye).
  const file = "app/store/[storeSlug]/page.tsx";
  assert.equal(ownerOf(file), "shared");
  assert.deepEqual(decisions([file]), { panel: true, taktikalp46: true, karpanel: true });
});

test("ortak dosya (en az 5 gerçek yol) → hepsi DERLE", () => {
  assert.ok(SHARED_FILES.length >= 5);
  for (const file of SHARED_FILES) {
    assert.deepEqual(decisions([file]), { panel: true, taktikalp46: true, karpanel: true }, file);
  }
  // petra projesi de ortak dosyada derler (kendi dalında olduğu sürece; karar yalnız dosyaya bakar)
  assert.equal(changedFilesAffectSite({ siteKey: "petra", files: [SHARED_FILES[0]] }).build, true);
});

test("yalnız docs/x.md + tests/y.test.ts → hepsi ATLA", () => {
  assert.deepEqual(decisions(["docs/x.md", "tests/y.test.ts"]), { panel: false, taktikalp46: false, karpanel: false });
});

test("her NON_BUILD kalıbı tek başına ATLA'ya yol açar", () => {
  const SAMPLES: Record<string, string> = {
    "docs/**": "docs/superpowers/plans/x.txt",
    "*.md": "CHANGELOG.md",
    "tests/**": "tests/alt/klasor/z.test.ts",
    ".github/**": ".github/workflows/check-live.yml",
    ".githooks/**": ".githooks/pre-push",
    "supabase/**": "supabase/platform/migrations/9999_x.sql",
  };
  assert.deepEqual([...NON_BUILD_PATTERNS].sort(), Object.keys(SAMPLES).sort(), "NON_BUILD_PATTERNS ile test örnekleri aynı kalıpları kapsamalı");
  for (const [pattern, sample] of Object.entries(SAMPLES)) {
    assert.deepEqual(decisions([sample]), { panel: false, taktikalp46: false, karpanel: false }, `${pattern} → ${sample}`);
    assert.equal(changedFilesAffectSite({ siteKey: "petra", files: [sample] }).build, false, `${pattern} → ${sample} (petra)`);
  }
});

test("kök *.md ve docs/ altı atlanır ama iç klasördeki .md atlanmaz (kalıp daha dar)", () => {
  assert.equal(changedFilesAffectSite({ siteKey: "panel", files: ["README.md"] }).build, false);
  assert.equal(changedFilesAffectSite({ siteKey: "panel", files: ["docs/a/b/c.md"] }).build, false);
  assert.equal(changedFilesAffectSite({ siteKey: "panel", files: ["lib/fonts/README.md"] }).build, true);
});

test("NON_BUILD dosyası sahibi kim olursa olsun yok sayılır (petra/karpanel/taktikalp46'ya ait supabase dosyası)", () => {
  const files = [
    real("taktikalp46", "supabase/platform/migrations/0025_taktikalp46_catalog_categories.sql"),
    real("karpanel", "supabase/platform/migrations/0060_karpanel_schema.sql"),
  ];
  assert.deepEqual(decisions(files), { panel: false, taktikalp46: false, karpanel: false });
});

test("files null / boş → DERLE", () => {
  assert.deepEqual(decisions(null), { panel: true, taktikalp46: true, karpanel: true });
  assert.deepEqual(decisions([]), { panel: true, taktikalp46: true, karpanel: true });
  assert.match(changedFilesAffectSite({ siteKey: "panel", files: null }).reason, /bilinm/i);
});

test("registry'de olmayan siteKey → DERLE", () => {
  assert.equal(changedFilesAffectSite({ siteKey: "yok-boyle-site", files: ["docs/x.md"] }).build, true);
  assert.equal(changedFilesAffectSite({ siteKey: "", files: ["docs/x.md"] }).build, true);
});

test("karışık: karpanel + ortak → hepsi DERLE", () => {
  assert.deepEqual(decisions([KARPANEL_FILES[0], SHARED_FILES[0]]), { panel: true, taktikalp46: true, karpanel: true });
});

test("karışık: karpanel + docs → karpanel DERLE, diğerleri ATLA", () => {
  assert.deepEqual(decisions([KARPANEL_FILES[0], "docs/x.md"]), { panel: false, taktikalp46: false, karpanel: true });
});

test("karışık: iki farklı sitenin dosyası → ikisi de DERLE, üçüncüsü ATLA", () => {
  assert.deepEqual(decisions([KARPANEL_FILES[0], PANEL_FILES[0]]), { panel: true, taktikalp46: false, karpanel: true });
});

const CROSS_OWNER_FILES = [
  real("petra", "components/sites/petra/petra-not-found.tsx"),
  real("petra", "lib/sites/petra-sitemap.ts"),
  real("taktikalp46", "lib/sites/taktikalp46/showcase.tsx"),
  real("taktikalp46", "lib/fonts/store/barlow-400-latin.woff2"), // lib/fonts/store/** deseni
];

test("registry sharedBuildInputs'a uyan site dosyası ortak dosya gibi → hepsi DERLE", () => {
  assert.ok(sharedBuildInputPatterns().length > 0);
  for (const file of CROSS_OWNER_FILES) {
    assert.deepEqual(decisions([file]), { panel: true, taktikalp46: true, karpanel: true }, file);
  }
});

test("sharedBuildInputs deseni: ** alt klasörleri de kapsar, * tek parça; sahte site özel desenini kullanır", () => {
  assert.equal(matchesRepoPattern("lib/fonts/store/a/b.woff2", "lib/fonts/store/**"), true);
  assert.equal(matchesRepoPattern("lib/fonts/other/a.woff2", "lib/fonts/store/**"), false);
  assert.equal(matchesRepoPattern("lib/x/a/b.ts", "lib/x/*.ts"), false);
  const fake = [{ ...SITES[0], key: "sahte", sharedBuildInputs: ["lib/sites/karpanel/phone.ts"] }, SITES[0]];
  assert.equal(changedFilesAffectSite({ siteKey: "panel", files: ["lib/sites/karpanel/phone.ts"] }, fake).build, true);
  assert.equal(changedFilesAffectSite({ siteKey: "panel", files: ["lib/sites/karpanel/phone.ts"] }, [SITES[0]]).build, false);
});

test("petra'ya ait, başka sahipten ulaşılamayan dosya (yalnız app/(public) kullanır) → üç ana site de ATLA", () => {
  const file = real("petra", "components/sections/engineering-process.tsx");
  assert.ok(!sharedBuildInputPatterns().some((pattern) => matchesRepoPattern(file, pattern)));
  assert.deepEqual(decisions([file]), { panel: false, taktikalp46: false, karpanel: false });
});

test("başka sitede de sunulan rota dosyaları → hepsi DERLE", () => {
  // /auth/callback mağaza sitelerinde de açık (route-policy); cron rotası her sitede açık.
  for (const file of [real("panel", "app/auth/callback/route.ts"), real("karpanel", "app/api/jobs/daily/route.ts")]) {
    assert.deepEqual(decisions([file]), { panel: true, taktikalp46: true, karpanel: true }, file);
  }
});

test("dolaylı ulaşılan site dosyaları (zincirin ucu) ve public adresleri → hepsi DERLE", () => {
  for (const file of [
    real("petra", "lib/data/petra/site-config.ts"), // petra-not-found → site-config
    real("petra", "lib/cms/adapters/index.ts"), // petra-sitemap → resolve-solutions → adapters
    real("taktikalp46", "lib/sites/taktikalp46/storefront-home.tsx"), // showcase → storefront-home
    real("taktikalp46", "public/images/categories/canta.jpg"), // category-fallback-images.ts adresi
  ]) {
    assert.deepEqual(decisions([file]), { panel: true, taktikalp46: true, karpanel: true }, file);
  }
});

test("app/sites altındaki sitelerin public/sites/<key> görselleri yalnız kendi sitesini derler (route-policy şablonu rota yolu, 2026-12-10)", () => {
  // Yalnız kendi layout'u kullanıyor (app/sites/karpanel/layout.tsx).
  assert.deepEqual(decisions([real("karpanel", "public/sites/karpanel/apple-touch-icon.png")]), { panel: false, taktikalp46: false, karpanel: true });
  for (const file of ["public/sites/belmonta/bg/consult-mobile.jpg", "public/sites/belmonta/bg/consult-wide.jpg"]) {
    assert.equal(ownerOf(file), "belmonta", file);
    for (const siteKey of ["panel", "taktikalp46", "karpanel"]) {
      assert.equal(changedFilesAffectSite({ siteKey, files: [file] }).build, false, `${siteKey} ← ${file}`);
    }
    assert.equal(changedFilesAffectSite({ siteKey: "belmonta", files: [file] }).build, true, file);
  }
});

test("Windows tarzı ters eğik çizgili yollar ileri eğik çizgiyle aynı davranır", () => {
  const win = (file: string) => file.replace(/\//g, "\\");
  assert.deepEqual(decisions([win(KARPANEL_FILES[0])]), decisions([KARPANEL_FILES[0]]));
  assert.deepEqual(decisions([win("docs/x.md"), win("tests/y.test.ts")]), { panel: false, taktikalp46: false, karpanel: false });
  assert.deepEqual(decisions([win(SHARED_FILES[0])]), { panel: true, taktikalp46: true, karpanel: true });
  assert.deepEqual(decisions([win(CROSS_OWNER_FILES[0])]), { panel: true, taktikalp46: true, karpanel: true });
  assert.deepEqual(decisions(["./docs/x.md"]), { panel: false, taktikalp46: false, karpanel: false });
});

test("karar nedeni Türkçe ve neyin belirlediğini söyler", () => {
  const build = changedFilesAffectSite({ siteKey: "panel", files: [SHARED_FILES[3], "docs/x.md"] });
  assert.equal(build.build, true);
  assert.ok(build.reason.includes(SHARED_FILES[3]), build.reason);
  const skip = changedFilesAffectSite({ siteKey: "panel", files: [KARPANEL_FILES[0], "docs/x.md"] });
  assert.equal(skip.build, false);
  assert.match(skip.reason, /başka sitelerin/);
  assert.match(changedFilesAffectSite({ siteKey: "panel", files: ["docs/x.md"] }).reason, /derlemeyi etkilemeyen/);
});

/**
 * Günlük güvenlik derlemesi — karar ATLA olacaksa ve önceki başarılı yayının commit'i
 * ŞU ANDAN 20 saatten eskiyse DERLE; commit zamanı okunamazsa DERLE.
 * `commitTimes` verilmezse (yalnız dosya mantığını sınayan çağrılar) bu kural uygulanmaz.
 */
const HOUR = 3600;
const NOW = 1_800_000_000;

test("güvenlik ağı: ATLA kararı + önceki commit 20 saatten yeni → ATLA kalır", () => {
  const decision = changedFilesAffectSite({ siteKey: "panel", files: [KARPANEL_FILES[0]], commitTimes: { previous: NOW - 19 * HOUR, now: NOW } });
  assert.equal(decision.build, false);
});

test("güvenlik ağı: tam 20 saat → ATLA kalır (sınır: 20 saatten FAZLA)", () => {
  assert.equal(DAILY_SAFETY_BUILD_SECONDS, 20 * HOUR);
  const decision = changedFilesAffectSite({ siteKey: "panel", files: [KARPANEL_FILES[0]], commitTimes: { previous: NOW - 20 * HOUR, now: NOW } });
  assert.equal(decision.build, false);
});

test("güvenlik ağı: ATLA kararı + önceki commit 20 saatten eski → DERLE (günlük güvenlik derlemesi)", () => {
  for (const siteKey of ["panel", "taktikalp46"]) {
    const decision = changedFilesAffectSite({ siteKey, files: [KARPANEL_FILES[0], "docs/x.md"], commitTimes: { previous: NOW - 20 * HOUR - 1, now: NOW } });
    assert.equal(decision.build, true, siteKey);
    assert.match(decision.reason, /günlük güvenlik derlemesi: canlı 20 saatten eski/);
  }
});

test("güvenlik ağı: commit zamanı okunamazsa (null / sayı değil) ATLA yerine DERLE", () => {
  for (const commitTimes of [
    { previous: null, now: NOW },
    { previous: NOW, now: null },
    { previous: null, now: null },
    { previous: Number.NaN, now: NOW },
  ]) {
    const decision = changedFilesAffectSite({ siteKey: "panel", files: [KARPANEL_FILES[0]], commitTimes });
    assert.equal(decision.build, true, JSON.stringify(commitTimes));
    assert.match(decision.reason, /commit zamanı okunamadı/);
  }
});

test("güvenlik ağı: commit zamanı gelecekte (5 dk paydan fazla) → belirsiz → DERLE; 5 dk içinde → ATLA", () => {
  const future = changedFilesAffectSite({ siteKey: "panel", files: [KARPANEL_FILES[0]], commitTimes: { previous: NOW + HOUR, now: NOW } });
  assert.equal(future.build, true);
  assert.match(future.reason, /commit zamanı gelecekte/);
  const smallSkew = changedFilesAffectSite({ siteKey: "panel", files: [KARPANEL_FILES[0]], commitTimes: { previous: NOW + 4 * 60, now: NOW } });
  assert.equal(smallSkew.build, false);
});

test("güvenlik ağı DERLE kararlarını değiştirmez (zamandan bağımsız, gerekçe aynı)", () => {
  const without = changedFilesAffectSite({ siteKey: "karpanel", files: [KARPANEL_FILES[0]] });
  const withTimes = changedFilesAffectSite({ siteKey: "karpanel", files: [KARPANEL_FILES[0]], commitTimes: { previous: NOW - 30 * 24 * HOUR, now: NOW } });
  const unreadable = changedFilesAffectSite({ siteKey: "karpanel", files: [KARPANEL_FILES[0]], commitTimes: { previous: null, now: null } });
  assert.equal(withTimes.build, true);
  assert.equal(withTimes.reason, without.reason);
  assert.equal(unreadable.reason, without.reason);
});
