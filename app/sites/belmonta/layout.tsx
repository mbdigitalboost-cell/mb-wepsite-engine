import type { Metadata } from "next";
import { BELMONT_OG_IMAGE, BELMONT_ORIGIN } from "@/lib/sites/belmonta/seo";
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
const SITE_TITLE = "Çeşme Satılık Villa ve Lüks Emlak | Belmont Gayrimenkul";
const SITE_DESCRIPTION =
  "Alaçatı, Mamurbaba, Paşalimanı, Çiftlikköy ve Şifne'de satılık lüks villa, taş ev ve butik otel. Gizli portföy ve uçtan uca güvenli gayrimenkul danışmanlığı.";

export const metadata: Metadata = {
  metadataBase: new URL(BELMONT_ORIGIN),
  icons: {
    icon: [
      { url: "/sites/belmonta/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/sites/belmonta/favicon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/sites/belmonta/apple-icon.png",
  },
  title: {
    absolute: SITE_TITLE,
    template: "%s | Belmont Gayrimenkul",
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "Çeşme satılık villa",
    "Alaçatı satılık villa",
    "Mamurbaba satılık villa",
    "Çeşme lüks emlak",
    "Paşalimanı satılık villa",
    "Çiftlikköy satılık villa",
    "Şifne satılık villa",
    "Belmont Gayrimenkul",
  ],
  alternates: { canonical: "/" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: {
    type: "website",
    locale: "tr_TR",
    siteName: "Belmont Gayrimenkul",
    url: "/",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: BELMONT_OG_IMAGE, width: 1200, height: 630, alt: "Belmont Gayrimenkul — Çeşme lüks villa portföyü" }],
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION, images: [BELMONT_OG_IMAGE] },
};

export default function BelmontaLayout({ children }: { children: React.ReactNode }) {
  return <div className={`bm ${belmontaFontClassName}`}>{children}</div>;
}
