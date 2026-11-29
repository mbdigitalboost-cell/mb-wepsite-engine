import { SITES, type SiteDefinition } from "./registry.ts";

/**
 * Saglamlik 3 — Vercel dağıtım ortam adından site anahtarı.
 * .github/workflows/check-live.yml (yayın sonrası check:live) kullanır.
 *
 * Vercel, GitHub'a her dağıtım için "Production – <vercel projesi>" ya da
 * "Preview – <vercel projesi>" adlı bir ortam bildirir (ayraç EN DASH ve
 * çevresinde boşluk). Eşleme `registry.ts` içindeki `vercelProject`
 * alanlarından üretilir; ayrı bir el listesi tutulmaz.
 *
 * "Production" kelimesi ve proje adı birebir aranır; Preview, bilinmeyen
 * proje, boş ya da bozuk metin → null (iş akışı o durumda hiçbir şey denetlemez).
 */

// Ayraç: kısa tire, EN DASH ya da EM DASH; çevresinde boşluk olabilir.
const PRODUCTION_ENVIRONMENT = /^\s*Production\s*[-–—]\s*(\S+)\s*$/;

/** Vercel ortam adından site anahtarı; Preview ya da bilinmeyen proje → null. */
export function siteKeyForDeploymentEnvironment(environment: string, sites: readonly SiteDefinition[] = SITES): string | null {
  if (typeof environment !== "string") return null;
  const match = PRODUCTION_ENVIRONMENT.exec(environment);
  if (!match) return null;
  const project = match[1];
  return sites.find((site) => site.vercelProject === project)?.key ?? null;
}
