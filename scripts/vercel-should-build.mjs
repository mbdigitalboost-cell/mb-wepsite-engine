// Faz 38 — Vercel "Ignored Build Step": her proje YALNIZ kendi sitesinin
// dallarını derlesin. Karar: lib/sites/build-scope.ts.
//
// Vercel sözleşmesi: çıkış 0 → derleme ATLANIR, çıkış 1 → derleme YAPILIR.
//
// VERCEL AYARI (Settings → Git → Ignored Build Step) — bu betiği bağlamak
// Cowork'ün işidir, kullanıcı onayıyla; kod Vercel ayarını değiştirmez:
//
//   [ -f scripts/vercel-should-build.mjs ] || exit 0; node scripts/vercel-should-build.mjs
//
// Baştaki dosya denetimi ŞART: Vercel komutu derlenen dalın KENDİ dosyalarıyla
// çalıştırır. Betiğin olmadığı bir dalda (ör. petra-production soyundaki bir
// dal, mağaza projesinde) çıplak `node …` 1'den farklı bir hatayla biter ve
// Vercel bunu "atla" değil HATALI deployment sayar (2026-11-27'de Petra
// projesinde aynen yaşandı). Betiği olmayan dal bu projenin dalı değildir → atla.
//
// Derlemeden ve `npm install`'dan ÖNCE çalışır: yalnız Node'un kendi
// modüllerini ve saf TS dosyalarını kullanır (Node 24 türleri kendisi ayıklar).
// Petra projesinin mevcut ayarı (scripts/vercel-ignore-build-petra.sh) ayrıdır
// ve bu betikle değişmez.
//
// DOSYA SÜZGECİ (yalnız ortak dalda): dal kuralı "derle" dese bile, proje
// kendi production dalını (main) derliyorsa değişen dosyalara bakılır; yalnız
// başka sitelerin / derlemeyi etkilemeyen dosyalar değiştiyse derleme ATLANIR
// (lib/sites/build-scope.ts → changedFilesAffectSite, sahiplik: ownership.ts).
// Önizleme dalları ve Petra (kendi dalı) eski davranışla aynen kalır.
//
// Karşılaştırma tabanı: Vercel `VERCEL_GIT_PREVIOUS_SHA` verir = bu projenin bu
// daldaki SON BAŞARILI deployment'ının commit'i. Atlanan push'lar "başarılı
// deployment" sayılmadığı için bir sonraki karşılaştırmaya kendiliğinden dahil
// olur; atlanan değişiklik ilgili siteyi sonradan etkilerse yine derlenir.
//
// GÜNLÜK GÜVENLİK DERLEMESİ: dosya kararı ATLA olsa bile önceki başarılı
// yayının commit'i ŞU ANDAN 24 saatten FAZLA eskiyse derlenir; commit
// zamanı okunamazsa da derlenir (build-scope.ts → DAILY_SAFETY_BUILD_SECONDS).
// Gece çalışan .github/workflows/nightly-refresh.yml Deploy Hook'u bu kuralı
// tetikler: Vercel'in KB'sine göre Deploy Hook dalın en son commit'ini derler ve
// Ignored Build Step o derlemede de çalışır.
//
// Yanlış ATLA canlı siteyi sessizce eski bırakır, yanlış DERLE yalnız dakika
// kaybettirir: git hatası, geçersiz/boş SHA, her beklenmeyen durum → DERLE.
import { execFileSync } from "node:child_process";
import { shouldBuild, changedFilesAffectSite } from "../lib/sites/build-scope.ts";
import { findSite, SHARED_BRANCH } from "../lib/sites/registry.ts";

const SHA_PATTERN = /^[0-9a-f]{7,40}$/i;

function firstLine(error) {
  const text = String(error?.stderr || error?.message || error || "").trim();
  return text.split(/\r?\n/)[0] || "(ayrıntı yok)";
}

function gitDiffNames(previous, head) {
  return execFileSync("git", ["-c", "core.quotePath=false", "diff", "--name-only", "--no-renames", previous, head], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 30_000,
  });
}

/** Commit'in zamanı (Unix saniye); okunamazsa null (→ DERLE). */
function commitTime(sha) {
  try {
    const text = execFileSync("git", ["log", "-1", "--format=%ct", sha], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 15_000,
    }).trim();
    return /^\d+$/.test(text) ? Number(text) : null;
  } catch (error) {
    console.log(`[vercel-should-build] commit zamanı okunamadı: ${sha.slice(0, 7)} (${firstLine(error)})`);
    return null;
  }
}

/** Değişen dosyaların listesi; alınamazsa null (→ DERLE). */
function changedFiles(previous, head) {
  let output;
  try {
    output = gitDiffNames(previous, head);
  } catch (firstError) {
    console.log(`[vercel-should-build] git diff başarısız (${firstLine(firstError)}); git fetch --deepen=50 deneniyor`);
    try {
      execFileSync("git", ["fetch", "--deepen=50"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60_000 });
    } catch (fetchError) {
      console.log(`[vercel-should-build] git fetch başarısız (${firstLine(fetchError)})`);
    }
    try {
      output = gitDiffNames(previous, head);
    } catch (secondError) {
      console.log(`[vercel-should-build] git diff yine başarısız (${firstLine(secondError)}); dosya listesi bilinmiyor`);
      return null;
    }
  }
  return output.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

const siteKey = process.env.SITE_KEY;
const ref = process.env.VERCEL_GIT_COMMIT_REF;
const decision = shouldBuild({ siteKey, ref });
const head = `SITE_KEY=${siteKey ?? "(yok)"} dal=${ref ?? "(yok)"}`;

let final = decision;
let detail = "";
try {
  const site = findSite(siteKey?.trim().toLowerCase());
  const filterApplies = decision.build && site !== undefined && ref?.trim() === site.deployBranch && site.deployBranch === SHARED_BRANCH;
  if (filterApplies) {
    const rawPrevious = process.env.VERCEL_GIT_PREVIOUS_SHA?.trim() ?? "";
    const rawCommit = process.env.VERCEL_GIT_COMMIT_SHA?.trim() ?? "";
    const previous = SHA_PATTERN.test(rawPrevious) ? rawPrevious : null;
    const newRef = SHA_PATTERN.test(rawCommit) ? rawCommit : "HEAD";
    const files = previous === null ? null : changedFiles(previous, newRef);
    final = changedFilesAffectSite({ siteKey: site.key, files });
    // Günlük güvenlik derlemesi yalnız ATLA kararında gerekir (diff başarılı → önceki SHA yerelde var).
    if (!final.build) {
      final = changedFilesAffectSite({ siteKey: site.key, files, commitTimes: { previous: commitTime(previous), now: Math.floor(Date.now() / 1000) } });
    }
    detail = ` önceki=${previous === null ? "yok" : previous.slice(0, 7)} yeni=${newRef === "HEAD" ? "HEAD" : newRef.slice(0, 7)} dosya=${files === null ? "bilinmiyor" : files.length}`;
  }
} catch (error) {
  final = { build: true, reason: `dosya süzgeci hata verdi (${firstLine(error)}); güvenli yol: derle` };
}

console.log(`[vercel-should-build] ${head}${detail} → ${final.build ? "DERLE" : "ATLA"}: ${final.reason}`);
process.exit(final.build ? 1 : 0);
