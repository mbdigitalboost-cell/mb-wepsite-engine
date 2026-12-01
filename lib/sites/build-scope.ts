import { SHARED_OWNER, normalizeRepoPath, ownerOf } from "./ownership.ts";
import { SHARED_BRANCH, SITES, type SiteDefinition } from "./registry.ts";

/**
 * Faz 38 — "bu Vercel projesi bu dalı derlemeli mi?" kararının saf mantığı.
 * scripts/vercel-should-build.mjs (Vercel → Ignored Build Step) kullanır.
 *
 * Amaç: her proje YALNIZ kendi sitesinin dallarını derlesin. Bugüne kadar
 * her push'ta bütün projeler derleme başlatıyordu (ör. bir Petra dalı,
 * mağaza ve panel projelerinde de önizleme derlemesi açıyordu).
 *
 *  - Production dalı: SITE_KEY'in `deployBranch`'i → derle.
 *  - Kendi önizleme dalları: `<siteKey>-*` → derle.
 *  - Ortak motor dalları (`faz-*`, `shared-*`): yalnız production dalı ortak
 *    dal (main) olan projelerde derle. Ayrı soydaki site (Petra) derlemez.
 *  - Başka bir sitenin dalı (`<başkaKey>-*` ya da onun production dalı) → ASLA.
 *  - Bunların dışındaki her dal → atla (dal adı kuralı: SITE_IZOLASYON.md).
 *
 * SITE_KEY yoksa/bilinmiyorsa "derle" döner: derleme scripts/check-site-env.mjs'te
 * açıklayıcı hatayla durur (sessizce atlanan bir production yayını olmasın).
 */

export interface BuildDecision {
  build: boolean;
  reason: string;
}

/** Ortak motor üzerinde çalışılan dalların ön ekleri (yalnız main'den yayınlanan projeler derler). */
export const SHARED_PREVIEW_PREFIXES: readonly string[] = ["faz-", "shared-"];

export function shouldBuild(input: { siteKey?: string | null; ref?: string | null }, sites: readonly SiteDefinition[] = SITES): BuildDecision {
  const siteKey = input.siteKey?.trim().toLowerCase();
  const ref = input.ref?.trim();
  const site = siteKey ? sites.find((candidate) => candidate.key === siteKey) : undefined;

  if (!site) return { build: true, reason: `SITE_KEY ${siteKey ? `"${siteKey}" registry'de yok` : "tanımlı değil"}; derleme check-site-env'de durur` };
  if (!ref) return { build: true, reason: "dal bilgisi yok (git dışı deploy)" };

  if (ref === site.deployBranch) return { build: true, reason: `"${ref}" ${site.key} sitesinin production dalı` };
  if (ref.startsWith(`${site.key}-`)) return { build: true, reason: `"${ref}" ${site.key} sitesinin önizleme dalı` };

  for (const other of sites) {
    if (other.key === site.key) continue;
    if (ref.startsWith(`${other.key}-`)) return { build: false, reason: `"${ref}" ${other.key} sitesinin dalı` };
    if (ref === other.deployBranch && other.deployBranch !== site.deployBranch) {
      return { build: false, reason: `"${ref}" ${other.key} sitesinin production dalı` };
    }
  }

  if (site.deployBranch === SHARED_BRANCH && SHARED_PREVIEW_PREFIXES.some((prefix) => ref.startsWith(prefix))) {
    return { build: true, reason: `"${ref}" ortak motor dalı; ${site.key} "${SHARED_BRANCH}"den yayınlanıyor` };
  }

  return { build: false, reason: `"${ref}" ${site.key} sitesinin dalı değil (derlenenler: ${site.deployBranch}, ${site.key}-*${site.deployBranch === SHARED_BRANCH ? `, ${SHARED_PREVIEW_PREFIXES.map((prefix) => `${prefix}*`).join(", ")}` : ""})` };
}

/**
 * Derleme kapsamı — "değişen dosyalar bu siteyi etkiliyor mu?" kararı (saf mantık).
 * scripts/vercel-should-build.mjs bunu `git diff` çıktısıyla çağırır.
 *
 * Yanlış ATLA canlı siteyi sessizce eski bırakır; yanlış DERLE yalnız dakika
 * kaybettirir. Bu yüzden şüphede karar DERLE'dir.
 *
 * Kural (her değişen dosya için):
 *  1. NON_BUILD_PATTERNS'e uyuyorsa sahibi kim olursa olsun yok sayılır.
 *  2. Sahibi ortak ("shared"), bu site ya da bir sitenin sharedBuildInputs deseninde ise → DERLE.
 *  3. Geriye yalnız başka sitelerin dosyaları kaldıysa (ya da hepsi yok sayıldıysa) → ATLA.
 * `files` null (bilinmiyor) / boş ya da siteKey registry'de yoksa → DERLE.
 */

/**
 * Derlemeyi etkilemeyen yollar. Doğrulandı: app/lib/components/next.config/proxy bu
 * klasörlerden hiçbir şey içe almaz ve çalışırken okumaz (yalnız yorumlarda adı geçer).
 * "*.md" yalnız kök dizindeki dosyalar; docs/** altındaki her şey zaten kapsanır.
 */
export const NON_BUILD_PATTERNS: readonly string[] = ["docs/**", "*.md", "tests/**", ".github/**", ".githooks/**", "supabase/**"];

/**
 * Başka bir sahibin (ortak kod ya da başka bir site) doğrudan ya da dolaylı (içe aktarma zinciriyle)
 * içe aldığı / yüklediği / public adresiyle kullandığı site
 * dosyalarının desenleri: her sitenin `sharedBuildInputs` alanı (lib/sites/registry.ts).
 * Bunlardan biri değişince diğer projelerin çıktısı da değişir; bu yüzden ortak dosya
 * gibi sayılır. Liste tests/build-scope-imports.test.ts ile depodan taranarak doğrulanır.
 */
export function sharedBuildInputPatterns(sites: readonly SiteDefinition[] = SITES): string[] {
  return sites.flatMap((site) => site.sharedBuildInputs);
}

/** "**" kalan her şey (alt klasörler dahil), "*" tek yol parçası içinde her şey. */
function patternToRegExp(pattern: string): RegExp {
  const source = pattern
    .split("**")
    .map((part) => part.split("*").map((chunk) => chunk.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*"))
    .join(".*");
  return new RegExp(`^${source}$`);
}

/** Yol (normalleştirilmiş, "/" ayraçlı) desene uyuyor mu? */
export function matchesRepoPattern(file: string, pattern: string): boolean {
  return patternToRegExp(pattern).test(normalizeRepoPath(file));
}

const NON_BUILD_REGEXES = NON_BUILD_PATTERNS.map(patternToRegExp);

/**
 * Günlük güvenlik derlemesi: karar ATLA olacakken, bu projenin son başarılı
 * yayınının commit'i (VERCEL_GIT_PREVIOUS_SHA) ŞU ANDAN bu kadar saniyeden FAZLA
 * eskiyse yine de derlenir (yeni commit gelmese bile gece Deploy Hook'u bunu tetikler). Sahiplik haritasında ya da `sharedBuildInputs`'ta
 * gözden kaçmış bir bağımlılık varsa canlı en geç ~1 gün eski kalır: eşik 20 saat, gece
 * tetikleyici 24 saatte bir çalıştığı için bir önceki geceden kalan yayın her gece eşiği aşar.
 */
export const DAILY_SAFETY_BUILD_SECONDS = 20 * 60 * 60;

/** Commit zamanı şu andan en çok bu kadar ileride olabilir (saat farkı); fazlası belirsiz sayılır → derle. */
export const CLOCK_SKEW_TOLERANCE_SECONDS = 5 * 60;

/** `previous`: önceki yayının commit zamanı (Unix saniye, `git log -1 --format=%ct`; okunamazsa null). `now`: şimdiki zaman (Unix saniye). */
export interface CommitTimes {
  previous: number | null;
  now: number | null;
}

/**
 * ATLA kararına günlük güvenlik kuralını uygular. DERLE kararlarını değiştirmez.
 * Zaman okunamazsa (null / sayı değil) → DERLE.
 */
function applyDailySafetyBuild(decision: BuildDecision, times: CommitTimes): BuildDecision {
  if (decision.build) return decision;
  const { previous, now } = times;
  if (typeof previous !== "number" || typeof now !== "number" || !Number.isFinite(previous) || !Number.isFinite(now)) {
    return { build: true, reason: `commit zamanı okunamadı; güvenli yol: derle (dosya kararı ATLA idi: ${decision.reason})` };
  }
  // Commit zamanı gelecekte (geliştirici saati ileri) → belirsiz → derle. 5 dk pay saat farkı içindir.
  if (previous > now + CLOCK_SKEW_TOLERANCE_SECONDS) {
    return { build: true, reason: `commit zamanı gelecekte görünüyor; güvenli yol: derle (dosya kararı ATLA idi: ${decision.reason})` };
  }
  const ageSeconds = now - previous;
  if (ageSeconds > DAILY_SAFETY_BUILD_SECONDS) {
    return { build: true, reason: `günlük güvenlik derlemesi: canlı ${DAILY_SAFETY_BUILD_SECONDS / 3600} saatten eski (önceki yayının commit'i ${Math.floor(ageSeconds / 3600)} saat önce; dosya kararı ATLA idi)` };
  }
  return decision;
}

/**
 * `commitTimes` verilirse ATLA kararına günlük güvenlik kuralı uygulanır
 * (scripts/vercel-should-build.mjs her zaman verir). Verilmezse yalnız dosya kararı döner.
 */
export function changedFilesAffectSite(
  input: { siteKey: string; files: readonly string[] | null; commitTimes?: CommitTimes },
  sites: readonly SiteDefinition[] = SITES,
): BuildDecision {
  const decision = changedFilesDecision(input, sites);
  return input.commitTimes === undefined ? decision : applyDailySafetyBuild(decision, input.commitTimes);
}

function changedFilesDecision(input: { siteKey: string; files: readonly string[] | null }, sites: readonly SiteDefinition[]): BuildDecision {
  const siteKey = input.siteKey?.trim().toLowerCase();
  const site = siteKey ? sites.find((candidate) => candidate.key === siteKey) : undefined;
  if (!site) return { build: true, reason: `SITE_KEY ${siteKey ? `"${siteKey}" registry'de yok` : "tanımlı değil"}; değişen dosyalar değerlendirilemedi` };
  if (input.files === null) return { build: true, reason: "değişen dosya listesi bilinmiyor" };
  if (input.files.length === 0) return { build: true, reason: "değişen dosya listesi boş (karşılaştırma yapılamadı)" };

  const inputRegexes = sharedBuildInputPatterns(sites).map(patternToRegExp);
  let relevant = 0;
  let first: string | undefined;
  let firstWhy = "";
  for (const raw of input.files) {
    const file = normalizeRepoPath(raw);
    if (NON_BUILD_REGEXES.some((regex) => regex.test(file))) continue;
    const owner = ownerOf(file);
    let why: string | null = null;
    if (owner === SHARED_OWNER) why = "ortak dosya";
    else if (owner === site.key) why = `${site.key} sitesinin dosyası`;
    else if (inputRegexes.some((regex) => regex.test(file))) why = `${owner} dosyası ama ortak kod doğrudan ya da dolaylı kullanıyor`;
    if (why === null) continue;
    relevant += 1;
    if (first === undefined) {
      first = file;
      firstWhy = why;
    }
  }

  if (first !== undefined) {
    return { build: true, reason: `${first} (${firstWhy})${relevant > 1 ? ` ve ${relevant - 1} dosya daha` : ""} ${site.key} derlemesini etkiliyor; toplam ${input.files.length} dosya değişti` };
  }
  return { build: false, reason: `yalnız başka sitelerin / derlemeyi etkilemeyen dosyalar değişti (${input.files.length} dosya); ${site.key} çıktısı aynı kalır` };
}
