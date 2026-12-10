import {
  BELMONT_INSTAGRAM,
  BELMONT_OFFICE_ADDRESS,
  BELMONT_SAHIBINDEN_STORE,
  BELMONT_WHATSAPP,
  galleryImages,
  type BelmontListing,
} from "./listings";

/* [belmonta] SEO yardımcıları — meta açıklaması ve JSON-LD üreticileri.
   Kural: fiyat HİÇBİR yerde yazılmaz (kullanıcı kuralı). */

export const BELMONT_ORIGIN = "https://www.belmontluxuryrealestate.com";
export const BELMONT_OG_IMAGE = "/sites/belmonta/og-belmont.jpg";

/** Kelime sınırında kısaltır (arama sonucu açıklaması ~155 karakter). */
export function trimDescription(text: string, max = 155): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 80 ? lastSpace : cut.length).replace(/[,.;:\s]+$/, "")}…`;
}

export function listingMetaDescription(l: BelmontListing): string {
  const status = l.status === "satilik" ? "Satılık" : "Kiralık";
  const specs = l.specs.slice(0, 3).join(", ");
  return trimDescription(`${status} ${l.title}, ${l.district.replace(" · ", ", ")}. ${specs}. ${l.description[0]}`);
}

const AGENT_ID = `${BELMONT_ORIGIN}/#agent`;

export function agentJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    "@id": AGENT_ID,
    name: "Belmont Gayrimenkul",
    alternateName: "Belmont Real Estate Investments",
    url: BELMONT_ORIGIN,
    image: `${BELMONT_ORIGIN}${BELMONT_OG_IMAGE}`,
    telephone: `+${BELMONT_WHATSAPP}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: BELMONT_OFFICE_ADDRESS.split(",")[0],
      addressLocality: "Çeşme",
      addressRegion: "İzmir",
      addressCountry: "TR",
    },
    areaServed: ["Mamurbaba", "Alaçatı", "Boyalık", "Paşalimanı", "Çiftlikköy", "Ovacık", "Şifne", "Çeşme"].map((name) => ({
      "@type": "Place",
      name,
    })),
    sameAs: [BELMONT_INSTAGRAM, BELMONT_SAHIBINDEN_STORE],
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Belmont Gayrimenkul",
    url: BELMONT_ORIGIN,
    inLanguage: "tr-TR",
    publisher: { "@id": AGENT_ID },
  };
}

export function listingJsonLd(l: BelmontListing) {
  const url = `${BELMONT_ORIGIN}/ilan/${l.slug}`;
  const images = [l.cover, ...galleryImages(l).slice(0, 5)].map((src) => `${BELMONT_ORIGIN}${src}`);
  return [
    {
      "@context": "https://schema.org",
      "@type": "RealEstateListing",
      name: `${l.title} — ${l.district}`,
      url,
      description: listingMetaDescription(l),
      image: images,
      identifier: l.portfolioNo,
      inLanguage: "tr-TR",
      contentLocation: { "@type": "Place", name: l.district.replace(" · ", ", ") },
      provider: { "@id": AGENT_ID },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Belmont Gayrimenkul", item: BELMONT_ORIGIN },
        { "@type": "ListItem", position: 2, name: "Portföy", item: `${BELMONT_ORIGIN}/#portfoy` },
        { "@type": "ListItem", position: 3, name: l.title, item: url },
      ],
    },
  ];
}

/** JSON-LD'yi güvenle HTML'e gömer ("<" kaçışlanır). */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/* ---------- alt sayfalar (bölge, rehber, İngilizce) ---------- */

export function breadcrumbJsonLd(items: readonly { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${BELMONT_ORIGIN}${it.path}`,
    })),
  };
}

/** hreflang: karşılıklı TR/EN eşleşmesi (x-default = Türkçe). */
export function alternateLanguages(trPath: string, enPath: string) {
  return { "tr-TR": trPath, en: enPath, "x-default": trPath };
}

export function articleJsonLd(args: { title: string; description: string; path: string; lang: "tr" | "en"; published: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: args.title,
    description: args.description,
    inLanguage: args.lang === "tr" ? "tr-TR" : "en",
    datePublished: args.published,
    dateModified: args.published,
    mainEntityOfPage: `${BELMONT_ORIGIN}${args.path}`,
    image: `${BELMONT_ORIGIN}${BELMONT_OG_IMAGE}`,
    author: { "@id": AGENT_ID },
    publisher: { "@id": AGENT_ID },
  };
}
