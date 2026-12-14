import Link from "next/link";

import type { Lang } from "./chrome";
import { LISTINGS_EN } from "@/lib/sites/belmonta/listings-en";
import { LATIN_NAME_PARTS, type BelmontListing } from "@/lib/sites/belmonta/listings";
import type { FaqItem } from "@/lib/sites/belmonta/faq";

/* [belmonta] Bölge, rehber ve İngilizce sayfalarının ortak parçaları (sunucu bileşenleri). */

export function listingHref(l: BelmontListing, lang: Lang): string {
  if (l.tag === "Gizli Portföy") return `/gizli-portfoy/${l.slug}`;
  return lang === "tr" ? `/ilan/${l.slug}` : `/en/listing/${l.slug}`;
}

/** Fiyatsız mini ilan kartı: kapak, bölge, başlık, ilk üç özellik. */
export function MiniCard({ listing, lang }: { listing: BelmontListing; lang: Lang }) {
  const en = lang === "en" ? (listing.en ?? LISTINGS_EN[listing.slug]) : undefined;
  const title = en?.title ?? listing.title;
  const specs = (en?.specs ?? listing.specs).slice(0, 3);
  const tag = en?.tag ?? listing.tag;
  return (
    <Link className="pg-card" href={listingHref(listing, lang)}>
      <span className="pg-card-art">
        <img src={listing.cover} alt={`${title} — ${listing.district}`} loading="lazy" />
        <span className="pg-card-tag">{tag}</span>
      </span>
      <span className="pg-card-body">
        <small>
          {listing.district.split(" · ").map((part, i) => (
            <span key={part} lang={LATIN_NAME_PARTS.has(part) ? "en" : undefined}>
              {i > 0 ? " · " : ""}
              {part}
            </span>
          ))}{" "}
          · {listing.portfolioNo}
        </small>
        <b>{title}</b>
        <span className="pg-card-specs">
          {specs.map((s) => (
            <i key={s}>{s}</i>
          ))}
        </span>
      </span>
    </Link>
  );
}

/** Açılır SSS (JS'siz, <details>). */
export function Faq({ items, title }: { items: readonly FaqItem[]; title: string }) {
  return (
    <section className="pg-faq wrap">
      <h2>{title}</h2>
      <div className="pg-faq-list">
        {items.map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
