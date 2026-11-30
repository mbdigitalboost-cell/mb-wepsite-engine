// Gece yenileme (.github/workflows/nightly-refresh.yml) için yardımcı.
//
//   node scripts/nightly-refresh-sites.mjs list
//     → main'den yayınlanan sitelerin listesi (JSON) GITHUB_OUTPUT'a `sites=` olarak
//       (yoksa stdout'a). Her kayıt: { site, hookSecret }. hookSecret adı
//       VERCEL_DEPLOY_HOOK_<SITE ANAHTARI BÜYÜK HARF>. Site listesi kayıttan
//       (lib/sites/registry.ts) gelir; iş akışında ayrı bir el listesi yoktur.
//
//   node scripts/nightly-refresh-sites.mjs gate
//     → bu site için Deploy Hook çağrılmalı mı? GITHUB_OUTPUT'a `call=true|false`.
//       Ortam: SITE, HOOK_PRESENT ("true"/"false"; URL'nin kendisi bu betiğe
//       VERİLMEZ), MAIN_SHA, GH_REPO, GH_TOKEN.
//       - Hook tanımlı değil → çağırma (hata değil).
//       - Vercel'in GitHub'a bildirdiği son BAŞARILI "Production – <vercelProject>"
//         dağıtımının commit'i main ile aynı → çağırma (yenilenecek bir şey yok).
//       - Farklı → çağır. Belirsizlikte (API hatası, kayıt yok) → çağır.
//
// Yalnız GET isteği yapar, yalnız Node'un kendi modüllerini ve saf TS kullanır.
import { appendFileSync } from "node:fs";
import { SITES, SHARED_BRANCH, findSite } from "../lib/sites/registry.ts";

function output(name, value) {
  const line = `${name}=${value}`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
  else console.log(line);
}

function listSites() {
  const sites = SITES.filter((site) => site.deployBranch === SHARED_BRANCH).map((site) => ({
    site: site.key,
    hookSecret: `VERCEL_DEPLOY_HOOK_${site.key.toUpperCase()}`,
  }));
  console.log(`Gece yenilenecek siteler (main'den yayınlananlar): ${sites.map((entry) => entry.site).join(", ")}`);
  output("sites", JSON.stringify(sites));
}

async function github(path) {
  const response = await fetch(`https://api.github.com/repos/${process.env.GH_REPO}${path}`, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "nightly-refresh",
      ...(process.env.GH_TOKEN ? { authorization: `Bearer ${process.env.GH_TOKEN}` } : {}),
    },
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status} (${path.split("?")[0]})`);
  return response.json();
}

/** Bu Vercel projesinin son başarılı production dağıtımının commit'i; yoksa null. */
async function latestProductionSha(vercelProject) {
  const environment = encodeURIComponent(`Production – ${vercelProject}`);
  const deployments = await github(`/deployments?environment=${environment}&per_page=20`);
  for (const deployment of deployments) {
    const statuses = await github(`/deployments/${deployment.id}/statuses?per_page=1`);
    if (statuses[0]?.state === "success") return deployment.sha;
  }
  return null;
}

async function gate() {
  const site = findSite(process.env.SITE);
  if (!site) {
    console.log(`::error::"${process.env.SITE}" site kaydında yok`);
    process.exit(1);
  }
  if (process.env.HOOK_PRESENT !== "true") {
    console.log(`${site.key}: VERCEL_DEPLOY_HOOK_${site.key.toUpperCase()} tanımlı değil; bu site atlandı.`);
    output("call", "false");
    return;
  }
  const mainSha = process.env.MAIN_SHA ?? "";
  let productionSha = null;
  try {
    productionSha = await latestProductionSha(site.vercelProject);
  } catch (error) {
    console.log(`${site.key}: production commit'i okunamadı (${error?.message ?? error}); güvenli yol: hook çağrılacak.`);
    output("call", "true");
    return;
  }
  if (productionSha === null) {
    console.log(`${site.key}: başarılı production dağıtımı bulunamadı; güvenli yol: hook çağrılacak.`);
    output("call", "true");
    return;
  }
  if (productionSha === mainSha) {
    console.log(`${site.key}: production zaten main'in son commit'inde (${mainSha.slice(0, 7)}); hook çağrılmayacak.`);
    output("call", "false");
    return;
  }
  console.log(`${site.key}: production ${productionSha.slice(0, 7)}, main ${mainSha.slice(0, 7)}; hook çağrılacak (Ignored Build Step 24 saat kuralıyla karar verir).`);
  output("call", "true");
}

const command = process.argv[2];
if (command === "list") listSites();
else if (command === "gate") await gate();
else {
  console.error("Kullanım: node scripts/nightly-refresh-sites.mjs list|gate");
  process.exit(2);
}
