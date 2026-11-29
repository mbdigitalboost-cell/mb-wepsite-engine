import { notFound } from "next/navigation";

/**
 * [karpanel] Faz 1 — saas segmentinin catch-all'ı (mağaza modeli,
 * app/store/[storeSlug]/[...unknownPath]). İki iş görür:
 *  1. /sites/karpanel/eslesmeyen-yol kök (Petra) 404'üne değil bu segmentin
 *     not-found.tsx'ine düşer.
 *  2. proxy, karpanel sitesinde izinsiz her yolu `/sites/karpanel/__404`
 *     olarak buraya rewrite eder (lib/sites/route-policy.ts, saas dalı).
 * notFound() yayın başlamadan atıldığı için HTTP durumu gerçekten 404.
 */
export default function UnknownKarpanelPath(): never {
  notFound();
}
