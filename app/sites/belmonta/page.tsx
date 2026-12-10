import type { Metadata } from "next";
import { agentJsonLd, alternateLanguages, jsonLdString, websiteJsonLd } from "@/lib/sites/belmonta/seo";
import HomeClient from "./home-client";

export const metadata: Metadata = {
  alternates: { canonical: "/", languages: alternateLanguages("/", "/en") },
};

/** [belmonta] Ana sayfa — içerik home-client.tsx'te (sekmeli portföy etkileşimli). */
export default function BelmontaHomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([agentJsonLd(), websiteJsonLd()]) }} />
      <HomeClient />
    </>
  );
}
