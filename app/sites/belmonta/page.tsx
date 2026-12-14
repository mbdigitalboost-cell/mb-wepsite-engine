import type { Metadata } from "next";
import { agentJsonLd, alternateLanguages, jsonLdString, websiteJsonLd } from "@/lib/sites/belmonta/seo";
import { getOpenListings } from "@/lib/sites/belmonta/db";
import HomeClient from "./home-client";

export const metadata: Metadata = {
  alternates: { canonical: "/", languages: alternateLanguages("/", "/en") },
};

/** [belmonta] Ana sayfa — içerik home-client.tsx'te (sekmeli portföy etkileşimli). */
export const revalidate = 60;

export default async function BelmontaHomePage() {
  const listings = await getOpenListings();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([agentJsonLd(), websiteJsonLd()]) }} />
      <HomeClient listings={listings} />
    </>
  );
}
