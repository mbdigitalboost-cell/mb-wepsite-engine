import type { Metadata } from "next";

import { GuideIndexView } from "../../guide-view";
import { BELMONT_OG_IMAGE, alternateLanguages } from "@/lib/sites/belmonta/seo";

/* [belmonta] Guides index (EN) — /en/guides. */

const TITLE = "Çeşme Real Estate Guides | Belmont Real Estate";
const DESCRIPTION =
  "How to buy a villa in Çeşme, which area suits you and how the process works: short, clear guides from Belmont Real Estate.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/en/guides", languages: alternateLanguages("/rehber", "/en/guides") },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Belmont Real Estate",
    url: "/en/guides",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: BELMONT_OG_IMAGE, width: 1200, height: 630, alt: TITLE }],
  },
};

export default function GuideIndexPageEn() {
  return <GuideIndexView lang="en" />;
}
