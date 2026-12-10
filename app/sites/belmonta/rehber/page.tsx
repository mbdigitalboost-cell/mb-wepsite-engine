import type { Metadata } from "next";

import { GuideIndexView } from "../guide-view";
import { BELMONT_OG_IMAGE, alternateLanguages } from "@/lib/sites/belmonta/seo";

/* [belmonta] Rehber dizini (TR) — /rehber. */

const TITLE = "Çeşme Emlak Rehberi";
const DESCRIPTION =
  "Çeşme'de villa alırken nelere bakılır, hangi bölge size uygun, satın alma süreci nasıl işler? Belmont Gayrimenkul'den kısa ve net rehberler.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/rehber", languages: alternateLanguages("/rehber", "/en/guides") },
  openGraph: {
    type: "website",
    locale: "tr_TR",
    siteName: "Belmont Gayrimenkul",
    url: "/rehber",
    title: `${TITLE} | Belmont Gayrimenkul`,
    description: DESCRIPTION,
    images: [{ url: BELMONT_OG_IMAGE, width: 1200, height: 630, alt: TITLE }],
  },
};

export default function GuideIndexPage() {
  return <GuideIndexView lang="tr" />;
}
