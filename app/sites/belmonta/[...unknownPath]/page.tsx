import { notFound } from "next/navigation";

/**
 * [belmonta] Segmentin catch-all'ı (karpanel/mağaza modeli). İki iş görür:
 *  1. /sites/belmonta/eslesmeyen-yol kök (Petra) 404'üne değil bu segmentin
 *     not-found.tsx'ine düşer.
 *  2. proxy, belmonta sitesinde izinsiz her yolu `/sites/belmonta/__404`
 *     olarak buraya rewrite eder (lib/sites/route-policy.ts, appHome "sites").
 * notFound() yayın başlamadan atıldığı için HTTP durumu gerçekten 404.
 */
export default function UnknownBelmontaPath(): never {
  notFound();
}
