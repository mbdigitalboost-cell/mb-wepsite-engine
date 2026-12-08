import type { Metadata } from "next";
import { belmontaFontClassName } from "./fonts";
import "./belmonta.css";

/**
 * [belmonta] Belmont Gayrimenkul segment kabuğu. Ziyaretçi sayfaları temiz
 * adreste görür (www.belmontluxuryrealestate.com/...); proxy kökü buraya
 * rewrite eder (lib/sites/route-policy.ts, appHome "sites" dalı — 2026-12-07).
 * Görünüm, Cowork'te onaylanan "Karanlık Lüks" mockup'ından uyarlanmıştır:
 * koyu sinematik hero + fildişi gövde. Kurallar: kiralık+satılık portföy,
 * fiyat gösterilmez, her ilanda WhatsApp + sahibinden linki.
 */
export const metadata: Metadata = {
  icons: {
    icon: [
      { url: "/sites/belmonta/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/sites/belmonta/favicon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/sites/belmonta/apple-icon.png",
  },
  title: {
    absolute: "Belmont Gayrimenkul — Çeşme Lüks Emlak | Luxury Real Estate",
    template: "%s | Belmont Gayrimenkul",
  },
  description:
    "Alaçatı, Mamurbaba, Şifne ve Çeşme Yarımadası'nın seçkin bölgelerinde satılık ve kiralık mülkler. Belmont Real Estate Investments — gizlilik ve güvenle yürütülen uçtan uca gayrimenkul deneyimi.",
};

export default function BelmontaLayout({ children }: { children: React.ReactNode }) {
  return <div className={`bm ${belmontaFontClassName}`}>{children}</div>;
}
