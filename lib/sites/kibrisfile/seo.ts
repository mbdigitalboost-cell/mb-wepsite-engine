import { BRAND, KF_ORIGIN, REGIONS } from "./brand.ts";
import { FAQ } from "./faq.ts";
import { SERVICES, type Service } from "./services.ts";

/* [kibrisfile] Yapılandırılmış veri (JSON-LD). Boş iletişim alanları yazılmaz. */

export const KF_OG_IMAGE = "/sites/kibrisfile/og.png";
const BUSINESS_ID = `${KF_ORIGIN}/#business`;

export function businessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    "@id": BUSINESS_ID,
    name: BRAND.name,
    legalName: BRAND.legalName,
    url: KF_ORIGIN,
    logo: `${KF_ORIGIN}/sites/kibrisfile/logo.png`,
    image: `${KF_ORIGIN}${KF_OG_IMAGE}`,
    description: "KKTC genelinde balkon, pencere, kedi, güvercin, merdiven boşluğu, galeri boşluğu ve inşaat güvenlik filesi uygulaması.",
    areaServed: REGIONS.map((name) => ({ "@type": "City", name })),
    sameAs: [BRAND.instagramUrl],
    ...(BRAND.phoneDisplay ? { telephone: BRAND.phoneDisplay } : {}),
    ...(BRAND.email ? { email: BRAND.email } : {}),
    ...(BRAND.address ? { address: { "@type": "PostalAddress", streetAddress: BRAND.address, addressCountry: "CY" } } : {}),
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Güvenlik filesi hizmetleri",
      itemListElement: SERVICES.map((s) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: s.title, url: `${KF_ORIGIN}/hizmet/${s.slug}` },
      })),
    },
  };
}

export function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

export function serviceJsonLd(s: Service) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: s.title,
    description: s.metaDescription,
    url: `${KF_ORIGIN}/hizmet/${s.slug}`,
    provider: { "@id": BUSINESS_ID },
    areaServed: REGIONS.map((name) => ({ "@type": "City", name })),
  };
}

export function breadcrumbJsonLd(s: Service) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: BRAND.name, item: `${KF_ORIGIN}/` },
      { "@type": "ListItem", position: 2, name: s.name, item: `${KF_ORIGIN}/hizmet/${s.slug}` },
    ],
  };
}

/** </script> kaçışı. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
