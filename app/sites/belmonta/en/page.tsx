import type { Metadata } from "next";
import Link from "next/link";

import { PageFooter, PageNav, WaIcon } from "../chrome";
import { MiniCard } from "../page-parts";
import { GUIDES_EN } from "@/lib/sites/belmonta/guides";
import { BELMONT_WHATSAPP } from "@/lib/sites/belmonta/listings";
import { getOpenListings } from "@/lib/sites/belmonta/db";
import { REGIONS } from "@/lib/sites/belmonta/regions";
import { BELMONT_OG_IMAGE, BELMONT_ORIGIN, alternateLanguages, jsonLdString } from "@/lib/sites/belmonta/seo";

/* [belmonta] English home — /en. For international buyers. NO PRICES. */

const TITLE = "Luxury Villas for Sale in Çeşme and Alaçatı | Belmont Real Estate";
const DESCRIPTION =
  "Luxury villas, stone houses and a boutique hotel for sale in Alaçatı, Mamurbaba, Paşalimanı, Çiftlikköy and Şifne. Private portfolio and end-to-end real estate advisory in Çeşme, Türkiye.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/en", languages: alternateLanguages("/", "/en") },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Belmont Real Estate",
    url: "/en",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: BELMONT_OG_IMAGE, width: 1200, height: 630, alt: "Belmont Real Estate — luxury villas in Çeşme" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [BELMONT_OG_IMAGE] },
};

const KICKERS: Record<string, string> = {
  mamurbaba: "Nature and large plots",
  ilica: "Coast and prestige",
  alacati: "Stone houses and old town",
  boyalik: "Tranquillity",
  pasalimani: "Beach and sunsets",
  ciftlikkoy: "Views and marina",
  ovacik: "Village character",
  sifne: "Community living",
  dalyan: "Sea views and privacy",
  fenerburnu: "Sea and views",
};

export const revalidate = 60;

export default async function BelmontaEnglishHome() {
  const LISTINGS = await getOpenListings();
  const wa = `https://wa.me/${BELMONT_WHATSAPP}?text=${encodeURIComponent("Hello, I would like information about your properties in Çeşme.")}`;
  const websiteLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Belmont Real Estate",
    url: `${BELMONT_ORIGIN}/en`,
    inLanguage: "en",
    publisher: { "@id": `${BELMONT_ORIGIN}/#agent` },
  };
  return (
    <>
      <PageNav lang="en" switchHref="/" />
      <main className="pg" lang="en">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(websiteLd) }} />

        <header className="pg-hero pg-hero-home pg-hero-media">
          <div className="hero-scene" aria-hidden="true">
            <video autoPlay muted loop playsInline preload="auto" poster="/sites/belmonta/hero-villa-poster.jpg" src="/hero-villa.mp4" />
          </div>
          <div className="hero-shade" />
          <div className="wrap pg-hero-in">
            <p className="eyebrow">Belmont Luxury Real Estate · Çeşme, Türkiye</p>
            <h1>Luxury Villas for Sale in Çeşme and Alaçatı</h1>
            <p className="pg-lead">
              Private portfolio of villas, stone houses and a boutique hotel on the Aegean coast — with discreet, end-to-end
              advisory by Eren Çam.
            </p>
            <div className="ld-ctas">
              <a className="btn btn-terra" href={wa} target="_blank" rel="noopener">
                <WaIcon /> Message on WhatsApp
              </a>
              <a className="btn btn-ghost-ivory" href="#portfolio">
                View Portfolio
              </a>
            </div>
          </div>
        </header>

        <section className="pg-sec" id="about">
          <div className="wrap pg-prose pg-narrow">
            <h2>Real estate on the Çeşme Peninsula, handled with discretion</h2>
            <p>
              Belmont Real Estate Investments represents buyers and sellers of select properties in İzmir–Çeşme, from
              detached villas on large plots in Mamurbaba to stone houses in Alaçatı and community living in Şifne. Many
              of our properties are shared only in a one-to-one conversation, and we do not publish prices openly.
            </p>
            <p>
              Whether you are searching for a summer home, a year-round residence or a commercial opportunity, we guide you
              from the first viewing to the title deed transfer. Our <Link href="/en/guides/buying-a-villa-in-cesme">buying guide</Link>{" "}
              explains the process step by step.
            </p>
          </div>
        </section>

        <section className="pg-sec pg-sec-alt" id="portfolio">
          <div className="wrap">
            <p className="eyebrow">Select Portfolio</p>
            <h2 className="pg-h2">Properties for Sale</h2>
            <div className="pg-grid">
              {LISTINGS.map((l) => (
                <MiniCard key={l.slug} listing={l} lang="en" />
              ))}
            </div>
          </div>
        </section>

        <section className="pg-sec" id="areas">
          <div className="wrap">
            <p className="eyebrow">Areas</p>
            <h2 className="pg-h2">Where Are You Looking?</h2>
            <div className="regions">
              {REGIONS.map((r) => (
                <Link className="region" href={`/en/regions/${r.en.enSlug}`} key={r.slug}>
                  <small>{KICKERS[r.slug]}</small>
                  <h3>{r.name}</h3>
                  <p>{r.en.lead}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="pg-sec pg-others">
          <div className="wrap">
            <h2 className="pg-h2">Guides</h2>
            <div className="pg-chips">
              {GUIDES_EN.map((g) => (
                <Link key={g.slug} href={`/en/guides/${g.slug}`}>
                  {g.title}
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="ld-bottom">
          <div className="wrap">
            <h2>Let&apos;s find the right property</h2>
            <p>Talk to Eren Çam directly for prices, viewings and our private portfolio.</p>
            <div className="ld-ctas">
              <a className="btn btn-terra" href={wa} target="_blank" rel="noopener">
                <WaIcon /> Contact on WhatsApp
              </a>
            </div>
          </div>
        </section>
      </main>
      <PageFooter lang="en" />
    </>
  );
}
