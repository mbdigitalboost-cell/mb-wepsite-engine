import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import ListingGallery from "./gallery-client";
import {
  BELMONT_WHATSAPP_DISPLAY,
  galleryImages,
  LATIN_NAME_PARTS,
  sahibindenLink,
  waLink,
} from "@/lib/sites/belmonta/listings";
import { getOpenListing, getOpenListings } from "@/lib/sites/belmonta/db";
import { faqJsonLd, listingFaqTr } from "@/lib/sites/belmonta/faq";
import { regionOfListing } from "@/lib/sites/belmonta/regions";
import { alternateLanguages, jsonLdString, listingJsonLd, listingMetaDescription } from "@/lib/sites/belmonta/seo";
import { Faq } from "../../page-parts";

/* [belmonta] İlan detay sayfası — tüm fotoğraflar + açıklama + özellikler.
   Kural: FİYAT GÖSTERİLMEZ; CTA'lar WhatsApp + sahibinden. */

function DistrictText({ district }: { district: string }) {
  const parts = district.split(" · ");
  return (
    <>
      {parts.map((part, i) => (
        <span key={part} lang={LATIN_NAME_PARTS.has(part) ? "en" : undefined}>
          {i > 0 ? " · " : ""}
          {part}
        </span>
      ))}
    </>
  );
}

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getOpenListings()).map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const listing = await getOpenListing(slug);
  if (!listing) return {};
  const statusLabel = listing.status === "satilik" ? "Satılık" : "Kiralık";
  const title = `${statusLabel} ${listing.title} — ${listing.district}`;
  const description = listingMetaDescription(listing);
  return {
    title,
    description,
    alternates: {
      canonical: `/ilan/${listing.slug}`,
      languages: alternateLanguages(`/ilan/${listing.slug}`, `/en/listing/${listing.slug}`),
    },
    openGraph: {
      type: "article",
      locale: "tr_TR",
      siteName: "Belmont Gayrimenkul",
      url: `/ilan/${listing.slug}`,
      title,
      description,
      images: [{ url: listing.cover, alt: `${listing.title} — ${listing.district}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [listing.cover] },
  };
}

function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.7 14.9L2 22l5.3-1.4A10 10 0 1 0 12 2Zm0 2a8 8 0 1 1-4.1 14.9l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 0 1 12 4Zm-3 3.8c-.2 0-.5 0-.7.3-.2.3-.9.9-.9 2.1 0 1.2.9 2.4 1 2.6.1.2 1.8 2.9 4.5 3.9 2.2.9 2.7.7 3.1.7.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3l-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.3 0-.4.1-.6l.6-.7c.2-.2.2-.4.1-.6l-.8-1.9c-.2-.5-.4-.5-.6-.5Z" />
    </svg>
  );
}

export default async function ListingDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const listing = await getOpenListing(slug);
  if (!listing) notFound();

  // Kapak her zaman ilk kare; ardından galerinin tamamı.
  const photos = [listing.cover, ...galleryImages(listing)];
  const sahibinden = sahibindenLink(listing);
  const statusLabel = listing.status === "satilik" ? "Satılık" : "Kiralık";
  const faqs = listingFaqTr(listing);
  const region = regionOfListing(listing);

  return (
    <main className="ldetail">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([...listingJsonLd(listing), faqJsonLd(faqs)]) }} />
      {/* Üst şerit */}
      <div className="ld-top">
        <div className="wrap">
          <Link className="ld-back" href="/#portfoy">
            ← Portföye Dön
          </Link>
        </div>
      </div>

      {/* Sol: kaydırmalı galeri · Sağ: başlık + açıklama (kullanıcı düzeni 2026-12-08) */}
      <section className="ld-main wrap">
        <div className="ld-left">
          <ListingGallery photos={photos} title={listing.title} />
        </div>
        <div className="ld-right">
          <p className="eyebrow">
            <DistrictText district={listing.district} /> · {statusLabel} · {listing.tag}
          </p>
          <h1>{listing.title}</h1>
          <p className="ld-pno">
            Portföy No <b>{listing.portfolioNo}</b>
          </p>
          <div className="ld-specs">
            {listing.specs.map((spec) => (
              <span key={spec}>{spec}</span>
            ))}
          </div>
          <div className="ld-desc">
            {listing.description.map((paragraph) => (
              <p key={paragraph.slice(0, 32)}>{paragraph}</p>
            ))}
            {listing.note ? <p className="ld-note">{listing.note}</p> : null}
            <p className="ld-note">
              Fiyat ve güncel durum için WhatsApp&apos;tan ulaşın — portföyümüzde fiyatlar yalnızca birebir görüşmede
              paylaşılır.
            </p>
          </div>
          <div className="ld-ctas">
            <a className="btn btn-terra" href={waLink(listing.title, listing.portfolioNo)} target="_blank" rel="noopener">
              <WaIcon /> WhatsApp&apos;tan Sor · {BELMONT_WHATSAPP_DISPLAY}
            </a>
            {sahibinden ? (
              <a className="btn btn-ghost" href={sahibinden} target="_blank" rel="noopener">
                Sahibinden&apos;de Gör ↗
              </a>
            ) : null}
          </div>
        </div>
      </section>

      {/* Altta: özellikler */}
      <section className="ld-feats wrap">
        <h2>Özellikler</h2>
        <ul>
          {listing.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </section>

      <Faq items={faqs} title="Sık Sorulan Sorular" />

      {region ? (
        <section className="ld-region wrap">
          <Link className="all-link" href={`/bolge/${region.slug}`}>
            {region.tr.h1} — bölge rehberi →
          </Link>
        </section>
      ) : null}

      {/* Alt CTA */}
      <section className="ld-bottom">
        <div className="wrap">
          <h2>Bu mülkle ilgileniyor musunuz?</h2>
          <p>Eren Çam ile birebir görüşün — fiyat, yer gösterimi ve tüm detaylar için.</p>
          <div className="ld-ctas">
            <a className="btn btn-terra" href={waLink(listing.title, listing.portfolioNo)} target="_blank" rel="noopener">
              <WaIcon /> WhatsApp&apos;tan Ulaşın
            </a>
            {sahibinden ? (
              <a className="btn btn-ghost-ivory" href={sahibinden} target="_blank" rel="noopener">
                Sahibinden İlanı ↗
              </a>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
