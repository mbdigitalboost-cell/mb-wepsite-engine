import { agentJsonLd, jsonLdString, websiteJsonLd } from "@/lib/sites/belmonta/seo";
import HomeClient from "./home-client";

/** [belmonta] Ana sayfa — içerik home-client.tsx'te (sekmeli portföy etkileşimli). */
export default function BelmontaHomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([agentJsonLd(), websiteJsonLd()]) }} />
      <HomeClient />
    </>
  );
}
