import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import ListingGallery from "../../../ilan/[slug]/gallery-client";
import { PageFooter, PageNav, WaIcon } from "../../../chrome";
import { Faq } from "../../../page-parts";
import { faqJsonLd, listingFaqEn } from "@/lib/sites/belmonta/faq";
import {
  BELMONT_WHATSAPP,
  BELMONT_WHATSAPP_DISPLAY,
  LATIN_NAME_PARTS,
  galleryImages,
  sahibindenLink,
} from "@/lib/sites/belmonta/listings";
import { getOpenListing, getOpenListings } from "@/lib/sites/belmonta/db";
import { LISTINGS_EN } from "@/lib/sites/belmonta/listings-en";
import { BELMONT_ORIGIN, alternateLanguages, breadcrumbJsonLd, jsonLdString, trimDescription } from "@/lib/sites/belmonta/seo";

/* [belmonta] Listing detail (EN) — /en/listing/<slug>. NO PRICES. */

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getOpenListings()).map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const listing = await getOpenListing(slug);
  const en = listing?.en ?? LISTINGS_EN[slug];
  if (!listing || !en) return {};
  const place = listing.district.replace(" · ", ", ");
  const title = `${en.title} for Sale in ${place} | Belmont Real Estate`;
  const description = trimDescription(`${en.title} for sale in ${place}. ${en.specs.slice(0, 3).join(", ")}. ${en.intro}`);
  const path = `/en/listing/${slug}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path, languages: alternateLanguages(`/ilan/${slug}`, path) },
    openGraph: {
      type: "article",
      locale: "en_US",
      siteName: "Belmont Real Estate",
      url: path,
      title,
      description,
      images: [{ url: listing.cover, alt: `${en.title} — ${place}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [listing.cover] },
  };
}

export default async function ListingDetailPageEn({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const listing = await getOpenListing(slug);
  const en = listing?.en ?? LISTINGS_EN[slug];
  if (!listing || !en) notFound();

  const photos = [listing.cover, ...galleryImages(listing)];
  const sahibinden = sahibindenLink(listing);
  const place = listing.district.replace(" · ", ", ");
  const path = `/en/listing/${slug}`;
  const url = `${BELMONT_ORIGIN}${path}`;
  const faqs = listingFaqEn(listing);
  const wa = `https://wa.me/${BELMONT_WHATSAPP}?text=${encodeURIComponent(
    `Hello, I would like information about "${en.title}" (Reference: ${listing.portfolioNo}).`,
  )}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "RealEstateListing",
      name: `${en.title} — ${place}`,
      url,
      description: trimDescription(en.intro, 300),
      image: photos.slice(0, 6).map((src) => `${BELMONT_ORIGIN}${src}`),
      identifier: listing.portfolioNo,
      inLanguage: "en",
      contentLocation: { "@type": "Place", name: place },
      provider: { "@id": `${BELMONT_ORIGIN}/#agent` },
    },
    breadcrumbJsonLd([
      { name: "Belmont Real Estate", path: "/en" },
      { name: "Portfolio", path: "/en#portfolio" },
      { name: en.title, path },
    ]),
    faqJsonLd(faqs),
  ];

  return (
    <>
      <PageNav lang="en" switchHref={`/ilan/${slug}`} />
      <main className="ldetail" lang="en">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
        <div className="ld-top">
          <div className="wrap">
            <Link className="ld-back" href="/en#portfolio">
              ← Back to Portfolio
            </Link>
          </div>
        </div>

        <section className="ld-main wrap">
          <div className="ld-left">
            <ListingGallery photos={photos} title={en.title} />
          </div>
          <div className="ld-right">
            <p className="eyebrow">
              {listing.district.split(" · ").map((part, i) => (
                <span key={part} lang={LATIN_NAME_PARTS.has(part) ? "en" : "tr"}>
                  {i > 0 ? " · " : ""}
                  {part}
                </span>
              ))}{" "}
              · For Sale · {en.tag}
            </p>
            <h1>{en.title}</h1>
            <p className="ld-pno">
              Reference <b>{listing.portfolioNo}</b>
            </p>
            <div className="ld-specs">
              {en.specs.map((spec) => (
                <span key={spec}>{spec}</span>
              ))}
            </div>
            <div className="ld-desc">
              <p>{en.intro}</p>
              <p className="ld-note">
                For the price and current availability, message us on WhatsApp — prices are shared only in a one-to-one
                conversation.
              </p>
            </div>
            <div className="ld-ctas">
              <a className="btn btn-terra" href={wa} target="_blank" rel="noopener">
                <WaIcon /> Ask on WhatsApp · {BELMONT_WHATSAPP_DISPLAY}
              </a>
              {sahibinden ? (
                <a className="btn btn-ghost" href={sahibinden} target="_blank" rel="noopener">
                  View on Sahibinden ↗
                </a>
              ) : null}
            </div>
          </div>
        </section>

        <section className="ld-feats wrap">
          <h2>Highlights</h2>
          <ul>
            {en.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </section>

        <Faq items={faqs} title="Frequently Asked Questions" />

        <section className="ld-bottom">
          <div className="wrap">
            <h2>Interested in this property?</h2>
            <p>Talk to Eren Çam directly — for the price, a viewing and all the details.</p>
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
