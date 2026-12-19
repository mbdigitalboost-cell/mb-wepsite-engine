import type { Metadata } from "next";
import { KF_ORIGIN } from "@/lib/sites/kibrisfile/brand";
import { KF_OG_IMAGE } from "@/lib/sites/kibrisfile/seo";
import { kibrisfileFontClassName } from "./fonts";
import "./kibrisfile.css";

/**
 * [kibrisfile] Kıbrıs File segment kabuğu. Ziyaretçi sayfaları temiz adreste görür;
 * proxy kökü buraya rewrite eder (lib/sites/route-policy.ts, appHome "sites").
 * Arama hedefi KKTC: başlık ve açıklamalar Kıbrıs + şehir adlarıyla yazılır.
 */
const SITE_TITLE = "Kıbrıs File | KKTC Balkon, Kedi, Güvercin ve Güvenlik Filesi";
const SITE_DESCRIPTION =
  "KKTC genelinde güvenlik filesi: balkon ve pencerede çocuk, kedi ve güvercin filesi; merdiven ve galeri boşluğu, inşaat güvenlik filesi. m² fiyatını hemen hesaplayın.";

export const metadata: Metadata = {
  metadataBase: new URL(KF_ORIGIN),
  icons: {
    icon: [
      { url: "/sites/kibrisfile/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/sites/kibrisfile/favicon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/sites/kibrisfile/apple-icon.png",
  },
  title: { absolute: SITE_TITLE, template: "%s | Kıbrıs File" },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: {
    type: "website",
    locale: "tr_CY",
    siteName: "Kıbrıs File",
    url: "/",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: KF_OG_IMAGE, width: 1200, height: 630, alt: "Kıbrıs File, KKTC güvenlik filesi" }],
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION, images: [KF_OG_IMAGE] },
};

export default function KibrisFileLayout({ children }: { children: React.ReactNode }) {
  return <div className={`kf ${kibrisfileFontClassName}`}>{children}</div>;
}
