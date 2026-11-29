// Saglamlik 3 — yayın sonrası check:live iş akışı (.github/workflows/check-live.yml)
// için: Vercel ortam adından (DEPLOYMENT_ENVIRONMENT) site anahtarını bulur.
//
// Girdi yalnız ortam değişkenidir (olay metni komut satırına gömülmez).
// Çıktı: site biliniyorsa `site=<anahtar>` satırı ($GITHUB_OUTPUT varsa oraya,
// yoksa stdout'a). Bilinmiyorsa (Preview, bilinmeyen proje) Türkçe bir atlama
// satırı yazar, çıktı üretmez ve 0 ile çıkar. Production olduğu halde kayıtta
// (lib/sites/registry.ts → vercelProject) bulunmayan proje ise HATAdır: 1 ile çıkar.
import { appendFileSync } from "node:fs";
import { isProductionEnvironment, siteKeyForDeploymentEnvironment } from "../lib/sites/deployment-site.ts";

const environment = process.env.DEPLOYMENT_ENVIRONMENT ?? "";
const siteKey = siteKeyForDeploymentEnvironment(environment);

if (!siteKey && isProductionEnvironment(environment)) {
  console.log(`::error::"${environment}" bir production ortamı ama site kaydında (lib/sites/registry.ts → vercelProject) karşılığı yok. Proje adı değiştiyse kaydı güncelleyin; bu yayın denetlenmedi.`);
  process.exit(1);
}

if (!siteKey) {
  console.log(`Atlandı: "${environment}" bir production ortamı değil (Preview ya da boş ad); denetim yapılmaz.`);
  process.exit(0);
}

console.log(`Ortam "${environment}" → site "${siteKey}"`);
const line = `site=${siteKey}`;
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
else console.log(line);
