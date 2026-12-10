import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { matchesRepoPattern } from "../lib/sites/build-scope.ts";
import { ownerOf, SHARED_OWNER } from "../lib/sites/ownership.ts";
import { SITES } from "../lib/sites/registry.ts";
import { decideRoute } from "../lib/sites/route-policy.ts";

/**
 * Derleme kapsamı — "başka sahibin dosyasını içe alan dosya" taraması.
 *
 * `changedFilesAffectSite` bir sitenin dosyası değişince diğer siteleri atlatır.
 * Ama başka sahibin (ortak ya da başka site) kodu o siteye ait bir dosyayı içe
 * alıyorsa, o dosya değişince başka siteler de farklı çıktı üretir; atlamak
 * canlıyı eski bırakır. Bu test bütün bu kenarları bulur ve hepsinin
 * her sitenin registry'deki sharedBuildInputs desenlerinden birine uymasını ister.
 */

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCAN_DIRS = ["app/", "lib/", "components/"];
const ROOT_ENTRY = /^(?:(?:proxy|middleware|instrumentation[^/]*)\.[cm]?[jt]s|[^/]+\.config\.[^/]+)$/;
const CODE_FILE = /\.(?:ts|tsx|js|mjs|cjs|mts|css)$/;
const RESOLVE_SUFFIXES = ["", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".mts", ".json", ".css", "/index.ts", "/index.tsx", "/index.js"];

function trackedFiles(): string[] {
  const result = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
  assert.equal(result.status, 0, `git ls-files başarısız: ${result.stderr}`);
  return result.stdout.split("\0").filter(Boolean);
}

/** package.json "prebuild" betiğinin çalıştırdığı scripts/*.mjs dosyaları: derleme sırasında çalışırlar. */
function prebuildScripts(): string[] {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { scripts?: Record<string, string> };
  return [...(pkg.scripts?.prebuild ?? "").matchAll(/scripts\/[\w.-]+\.(?:mjs|js|cjs)/g)].map((match) => match[0]);
}

/**
 * Yorumlar BİLEREK ayıklanmaz: yorum satırına alınmış bir içe aktarma fazladan kapsama
 * ekler (güvenli yön), ayıklama ise "/*" içeren bir metin ("docs/**") yüzünden gerçek
 * içe aktarmaları gizleyebilirdi.
 *
 * Yakalananlar: `import … from "x"`, `import "x"`, `import("x")`, `export … from "x"`,
 * `require("x")` ve `next/font/local` gibi `path: "./x.woff2"` başvuruları: hepsi tırnaklı
 * "./", "../" ya da "@/" ile başlayan bir yoldur; tek kalıpla yakalanır.
 */
const SPECIFIER = /(["'`])((?:\.{1,2}\/|@\/)[^"'`\s${}]+)\1/g;
/** Kök-göreli adres: "/images/a.jpg" (sorgu/parça atılır) ya da şablon başı "/images/cat/${slug}.jpg". */
const PUBLIC_URL = /(["'`])(\/[A-Za-z0-9_.@()[\]/-]+)((?:[?#][^"'`\s]*)?)(\$\{)?/g;

function resolveSpecifier(importer: string, specifier: string, tracked: ReadonlySet<string>): string | null {
  const base = specifier.startsWith("@/") ? specifier.slice(2) : path.posix.join(path.posix.dirname(importer), specifier);
  const normalized = path.posix.normalize(base);
  for (const suffix of RESOLVE_SUFFIXES) {
    const candidate = `${normalized}${suffix}`;
    if (tracked.has(candidate)) return candidate;
  }
  return null;
}

/**
 * İSTİSNA (kullanıcı onayı, 2026-12-10): rota yolu, dosya adresi değil.
 * lib/sites/route-policy.ts `sitesDirBasePath` içinde `/sites/${site.key}` şablonuyla
 * app/sites/<key> sakininin iç ROTA önekini kurar; public/ altındaki hiçbir dosyayı okumaz
 * ya da adreslemez. Şablon kuralı bunu "public/sites/ altındaki her dosya" diye
 * okuyordu ve her sitenin bütün görsellerini ortak derleme girdisi yapıyordu (Belmonta
 * görseli değişince panel, mağaza ve Kârdayım boşuna derleniyordu). Kapsam DAR: yalnız bu
 * dosya ve yalnız tam `/sites/` önekli şablon. Aynı dosyadaki düz adresler ("/sites/x/a.jpg")
 * ve daha derin şablonlar ("/sites/x/${slug}.jpg") ile başka dosyalardaki her şey taranmaya
 * devam eder (aşağıdaki negatif testler).
 */
const ROUTE_PREFIX_TEMPLATES_NOT_ASSETS: readonly { source: string; prefix: string }[] = [{ source: "lib/sites/route-policy.ts", prefix: "/sites/" }];

/** Bir kaynak dosyanın metnindeki kök-göreli adreslerin işaret ettiği izlenen public/ dosyaları. */
function publicUrlTargets(source: string, text: string, publicFiles: readonly string[], tracked: ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  for (const match of text.matchAll(PUBLIC_URL)) {
    const urlPath = match[2];
    if (match[4]) {
      // Şablon: "/images/categories/${slug}.jpg" → o klasördeki her dosya (güvenli yön).
      const dir = urlPath.slice(0, urlPath.lastIndexOf("/") + 1);
      if (ROUTE_PREFIX_TEMPLATES_NOT_ASSETS.some((entry) => entry.source === source && entry.prefix === dir)) continue;
      if (dir.length > 1) for (const file of publicFiles) if (file.startsWith(`public${dir}`)) out.add(file);
    } else if (tracked.has(`public${urlPath}`)) {
      out.add(`public${urlPath}`);
    }
  }
  return out;
}

/** Her kaynak dosyadan başvurduğu izlenen dosyalara kenarlar (içe aktarma + public/ adresleri). */
function buildGraph(): { edges: Map<string, Set<string>>; files: string[] } {
  const files = trackedFiles();
  const tracked = new Set(files);
  const publicFiles = files.filter((file) => file.startsWith("public/"));
  const extra = new Set(prebuildScripts());
  const sources = files.filter((file) => CODE_FILE.test(file) && (SCAN_DIRS.some((dir) => file.startsWith(dir)) || ROOT_ENTRY.test(file) || extra.has(file)));
  const edges = new Map<string, Set<string>>();
  for (const source of sources) {
    const text = readFileSync(path.join(ROOT, source), "utf8");
    const out = new Set<string>();
    for (const match of text.matchAll(SPECIFIER)) {
      const target = resolveSpecifier(source, match[2], tracked);
      if (target) out.add(target);
    }
    for (const target of publicUrlTargets(source, text, publicFiles, tracked)) out.add(target);
    out.delete(source);
    edges.set(source, out);
  }
  return { edges, files };
}

/**
 * İSTİSNA (denetçi kararı): bu rota dosyaları başka sitede de sunulur ama o sitelerde
 * dinamik `import()` satırlarına HİÇ ulaşılmaz; bu yüzden rota dosyasının kendisi girdi
 * sayılır, `import()` ile yüklediği dosyalar TAKİP EDİLMEZ.
 * app/api/jobs/daily/route.ts: saas dışındaki sitelerde işleyici en başta
 * `getCurrentSite().kind !== "saas"` ise `{ skipped: true }` döner; Kârdayım kütüphaneleri
 * (lib/sites/karpanel/notices, meta-ads) yalnız bu denetimden sonra, dinamik olarak yüklenir
 * ve diğer projelerde hiç çalışmaz.
 */
const SERVED_ELSEWHERE_DYNAMIC_IMPORTS_NOT_FOLLOWED: readonly string[] = ["app/api/jobs/daily/route.ts"];

const ROUTE_ENTRY = /\/(?:page|route)\.[jt]sx?$/;

/**
 * Sahibi bir site olan her app/**\/(page|route) dosyası için URL yolunu çıkarır (grup `(x)`
 * ve `_`/`@` klasörleri atılır, `[param]` → örnek değer) ve route-policy'ye sorar: main'den
 * yayınlanan BAŞKA bir sitede "next" (sunuluyor) ise dosya o sitede de derlenir → girdi.
 */
function servedElsewhereEntries(files: readonly string[]): string[] {
  const mainSites = SITES.filter((site) => site.deployBranch === "main");
  const served: string[] = [];
  for (const file of files) {
    if (!file.startsWith("app/") || !ROUTE_ENTRY.test(file)) continue;
    const owner = ownerOf(file);
    if (owner === SHARED_OWNER) continue;
    const segments = file
      .replace(/^app\//, "")
      .replace(ROUTE_ENTRY, "")
      .split("/")
      .filter((segment) => segment && !/^\(.*\)$/.test(segment) && !segment.startsWith("@") && !segment.startsWith("_"));
    const pathname = `/${segments.map((segment) => (segment.startsWith("[") ? "x" : segment)).join("/")}`;
    if (mainSites.some((site) => site.key !== owner && decideRoute({ site, pathname }).type === "next")) served.push(file);
  }
  return served;
}

/**
 * Başka bir sahibin dosyasından (ortak ya da başka site) doğrudan ya da DOLAYLI olarak
 * ulaşılan her site dosyası → ulaşan dosyalar. Önce sahibi farklı kenarlar bulunur
 * (başlangıç), sonra o dosyalardan her zincir boyunca (BFS) ilerlenir.
 */
function findCrossOwnerTargets(): Map<string, string[]> {
  const { edges, files } = buildGraph();
  const reached = new Map<string, string[]>();
  const queue: string[] = [];
  const add = (target: string, via: string) => {
    if (ownerOf(target) === SHARED_OWNER) return;
    const via0 = reached.get(target);
    if (via0) {
      if (via0.length < 3 && !via0.includes(via)) via0.push(via);
      return;
    }
    reached.set(target, [via]);
    queue.push(target);
  };
  for (const entry of servedElsewhereEntries(files)) add(entry, "route-policy: başka sitede de sunuluyor");
  for (const [source, targets] of edges) {
    const sourceOwner = ownerOf(source);
    for (const target of targets) if (ownerOf(target) !== sourceOwner) add(target, `${source} (${sourceOwner})`);
  }
  while (queue.length > 0) {
    const current = queue.shift() as string;
    if (SERVED_ELSEWHERE_DYNAMIC_IMPORTS_NOT_FOLLOWED.includes(current)) continue;
    for (const next of edges.get(current) ?? []) add(next, `${current} (dolaylı)`);
  }
  return reached;
}

const FIX_HINT =
  "Ne yapmalı: bu dosya başka sahibin kodu tarafından doğrudan ya da dolaylı olarak içe alınıyor / yükleniyor / adreslenerek kullanılıyor; değişince diğer siteler de farklı derlenir. " +
  "Yolu (ya da glob desenini) dosyanın sahibi sitenin lib/sites/registry.ts kaydındaki sharedBuildInputs alanına ekleyin (ya da içe almayı kaldırın / dosyayı ortak motora taşıyın).";

const PATTERNS = SITES.flatMap((site) => site.sharedBuildInputs.map((pattern) => ({ site: site.key, pattern })));

test("başka sahibin içe aldığı her site dosyası bir sitenin sharedBuildInputs desenine uyuyor", () => {
  const targets = findCrossOwnerTargets();
  const missing = [...targets.keys()].filter((target) => !PATTERNS.some(({ pattern }) => matchesRepoPattern(target, pattern))).sort();
  assert.deepEqual(
    missing,
    [],
    `${FIX_HINT}\nListede olmayanlar:
${missing.map((target) => `  ${target}  ← ${targets.get(target)?.join(", ")}`).join("\n")}`,
  );
});

test("sharedBuildInputs'ta eskimiş desen yok: her desen en az bir gerçek çapraz içe alma hedefine uyuyor", () => {
  const targets = [...findCrossOwnerTargets().keys()];
  const stale = PATTERNS.filter(({ pattern }) => !targets.some((target) => matchesRepoPattern(target, pattern)));
  assert.deepEqual(
    stale,
    [],
    `Bu desenler artık başka bir sahibin doğrudan ya da dolaylı kullandığı hiçbir dosyaya uymuyor (dosya silindi/taşındı ya da içe alma kalktı). registry sharedBuildInputs'tan çıkarın:\n${stale.map(({ site, pattern }) => `  ${site}: ${pattern}`).join("\n")}`,
  );
});

test("her sharedBuildInputs deseni yalnız bildiren sitenin dosyalarına uyuyor", () => {
  const files = trackedFiles();
  for (const { site, pattern } of PATTERNS) {
    assert.ok(!pattern.includes("\\") && !pattern.startsWith("./") && !pattern.startsWith("/"), `${pattern}: / ayraçlı, köke göreli olmalı`);
    const foreign = files.filter((file) => matchesRepoPattern(file, pattern) && ownerOf(file) !== site);
    assert.deepEqual(foreign, [], `${site} deseni "${pattern}" başka sahibin dosyalarına da uyuyor`);
  }
});

test("route-policy istisnası dar: yalnız route-policy.ts'teki tam `/sites/` önekli şablon susturulur", () => {
  const files = trackedFiles();
  const tracked = new Set(files);
  const publicFiles = files.filter((file) => file.startsWith("public/"));
  const siteImage = publicFiles.find((file) => file.startsWith("public/sites/belmonta/") && file.endsWith(".jpg"));
  assert.ok(siteImage, "denemek için public/sites/belmonta altında bir .jpg gerekli");
  const literal = `"${siteImage.slice("public".length)}"`;
  const deeperTemplate = "`" + siteImage.slice("public".length, siteImage.lastIndexOf("/") + 1) + "${slug}.jpg`";

  // İstisnanın kendisi: rota öneki şablonu kenar üretmez.
  assert.equal(publicUrlTargets("lib/sites/route-policy.ts", "return `/sites/${site.key}`;", publicFiles, tracked).size, 0);

  // Negatif: aynı dosyada düz adres ya da daha derin şablon YİNE yakalanır.
  assert.ok(publicUrlTargets("lib/sites/route-policy.ts", `const a = ${literal};`, publicFiles, tracked).has(siteImage));
  assert.ok(publicUrlTargets("lib/sites/route-policy.ts", `const a = ${deeperTemplate};`, publicFiles, tracked).has(siteImage));

  // Negatif: başka bir ortak dosyada düz adres de, aynı `/sites/` şablonu da yakalanır.
  assert.ok(publicUrlTargets("lib/commerce/ornek.ts", `const a = ${literal};`, publicFiles, tracked).has(siteImage));
  assert.ok(publicUrlTargets("lib/commerce/ornek.ts", "return `/sites/${key}`;", publicFiles, tracked).has(siteImage));
});

test("ortak dosyada düz bir Belmonta görsel adresi geçerse tarama kırmızı verir (sharedBuildInputs boşken)", () => {
  const files = trackedFiles();
  const tracked = new Set(files);
  const publicFiles = files.filter((file) => file.startsWith("public/"));
  const siteImage = publicFiles.find((file) => file.startsWith("public/sites/belmonta/") && file.endsWith(".jpg"));
  assert.ok(siteImage);
  const targets = publicUrlTargets("lib/commerce/ornek.ts", `<img src="${siteImage.slice("public".length)}" />`, publicFiles, tracked);
  const uncovered = [...targets].filter((target) => ownerOf(target) !== SHARED_OWNER && !PATTERNS.some((entry) => matchesRepoPattern(target, entry.pattern)));
  assert.deepEqual(uncovered, [siteImage], "kapsanmayan çapraz kullanım olarak raporlanmalı");
});
