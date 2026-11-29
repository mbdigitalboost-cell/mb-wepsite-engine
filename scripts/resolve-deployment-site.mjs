// Saglamlik 3 — yayın sonrası check:live iş akışı (.github/workflows/check-live.yml)
// için: Vercel ortam adından (DEPLOYMENT_ENVIRONMENT) site anahtarını bulur.
//
// Girdi yalnız ortam değişkenidir (olay metni komut satırına gömülmez).
// Çıktı: site biliniyorsa `site=<anahtar>` satırı ($GITHUB_OUTPUT varsa oraya,
// yoksa stdout'a). Bilinmiyorsa (Preview, bilinmeyen proje) Türkçe bir atlama
// satırı yazar, çıktı üretmez ve 0 ile çıkar.
import { appendFileSync } from "node:fs";
import { siteKeyForDeploymentEnvironment } from "../lib/sites/deployment-site.ts";

const environment = process.env.DEPLOYMENT_ENVIRONMENT ?? "";
const siteKey = siteKeyForDeploymentEnvironment(environment);

if (!siteKey) {
  console.log(`Atlandı: "${environment}" ortamı için denetlenecek bir production sitesi yok (Preview, bilinmeyen proje ya da boş ad).`);
  process.exit(0);
}

console.log(`Ortam "${environment}" → site "${siteKey}"`);
const line = `site=${siteKey}`;
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
else console.log(line);
