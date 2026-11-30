import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { matchesRepoPattern } from "../lib/sites/build-scope.ts";
import { ownerOf, SHARED_OWNER } from "../lib/sites/ownership.ts";
import { SITES } from "../lib/sites/registry.ts";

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
const ROOT_ENTRY = /^(?:proxy\.ts|next\.config\.[cm]?[jt]s|instrumentation[^/]*\.[jt]s)$/;
const CODE_FILE = /\.(?:ts|tsx|js|mjs|css)$/;
const RESOLVE_SUFFIXES = ["", ".ts", ".tsx", ".js", ".mjs", ".css", "/index.ts", "/index.tsx"];

function trackedFiles(): string[] {
  const result = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
  assert.equal(result.status, 0, `git ls-files başarısız: ${result.stderr}`);
  return result.stdout.split("\0").filter(Boolean);
}

/** Yorum satırlarını at (yorumdaki örnek yollar kenar sayılmasın). */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[\s;,{}()])\/\/.*$/gm, "$1");
}

/**
 * `import … from "x"`, `import "x"`, `import("x")`, `export … from "x"`, `require("x")`
 * ve `next/font/local` gibi `path: "./x.woff2"` başvuruları: hepsi tırnaklı bir
 * "./", "../" ya da "@/" ile başlayan yoldur; hepsini tek kalıpla yakalarız.
 */
const SPECIFIER = /(["'`])((?:\.{1,2}\/|@\/)[^"'`\s${}]+)\1/g;

function resolveSpecifier(importer: string, specifier: string, tracked: ReadonlySet<string>): string | null {
  const base = specifier.startsWith("@/") ? specifier.slice(2) : path.posix.join(path.posix.dirname(importer), specifier);
  const normalized = path.posix.normalize(base);
  for (const suffix of RESOLVE_SUFFIXES) {
    const candidate = `${normalized}${suffix}`;
    if (tracked.has(candidate)) return candidate;
  }
  return null;
}

function findCrossOwnerTargets(): Map<string, string[]> {
  const files = trackedFiles();
  const tracked = new Set(files);
  const sources = files.filter((file) => CODE_FILE.test(file) && (SCAN_DIRS.some((dir) => file.startsWith(dir)) || ROOT_ENTRY.test(file)));
  const targets = new Map<string, string[]>();
  for (const importer of sources) {
    const text = stripComments(readFileSync(path.join(ROOT, importer), "utf8"));
    const importerOwner = ownerOf(importer);
    for (const match of text.matchAll(SPECIFIER)) {
      const target = resolveSpecifier(importer, match[2], tracked);
      if (!target) continue;
      const targetOwner = ownerOf(target);
      if (targetOwner === SHARED_OWNER || targetOwner === importerOwner) continue;
      const importers = targets.get(target) ?? [];
      importers.push(`${importer} (${importerOwner} → ${targetOwner})`);
      targets.set(target, importers);
    }
  }
  return targets;
}

const FIX_HINT =
  "Ne yapmalı: bu dosya başka sahibin kodu tarafından içe alınıyor / yükleniyor; değişince diğer siteler de farklı derlenir. " +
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
    `Bu desenler artık başka bir sahibin içe aldığı hiçbir dosyaya uymuyor (dosya silindi/taşındı ya da içe alma kalktı). registry sharedBuildInputs'tan çıkarın:\n${stale.map(({ site, pattern }) => `  ${site}: ${pattern}`).join("\n")}`,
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
