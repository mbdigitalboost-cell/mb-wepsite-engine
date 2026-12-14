import Link from "next/link";

import { PageFooter, PageNav, WaIcon, type Lang } from "./chrome";
import { Faq, MiniCard } from "./page-parts";
import { faqJsonLd } from "@/lib/sites/belmonta/faq";
import { BELMONT_WHATSAPP, type BelmontListing } from "@/lib/sites/belmonta/listings";
import { REGIONS, listingsOfRegion, type Region } from "@/lib/sites/belmonta/regions";
import { breadcrumbJsonLd, jsonLdString } from "@/lib/sites/belmonta/seo";

/* [belmonta] Bölge sayfası gövdesi (TR ve EN). */

const L = {
  tr: {
    eyebrow: "Bölge Rehberi",
    why: "Bu bölgeyi öne çıkaranlar",
    suitable: "Kimler için uygun?",
    listings: (name: string) => `${name} Portföyümüz`,
    emptyTitle: "Şu an yayında ilan yok",
    emptyText:
      "Bu bölgedeki seçenekleri gizli portföyümüzden birebir görüşmede paylaşıyoruz. Aradığınız özellikleri iletin, uygun mülk çıktığında size öncelikle haber verelim.",
    waText: (name: string) => `Merhaba, ${name} bölgesindeki mülkler hakkında bilgi almak istiyorum.`,
    cta: "WhatsApp'tan Sorun",
    faq: "Sık Sorulan Sorular",
    commonFaq: "Fiyatları nasıl öğrenebilirim?",
    commonFaqA:
      "Portföyümüzde fiyatlar herkese açık yayınlanmaz; yalnızca birebir görüşmede paylaşılır. WhatsApp'tan ulaşmanız yeterli.",
    other: "Diğer Bölgeler",
    guideLink: ["/rehber/cesme-bolgeleri-hangi-bolge-size-uygun", "Bölgeleri karşılaştıran rehberimizi okuyun →"],
    home: "Ana Sayfa",
    regionsCrumb: "Bölgeler",
    switch: (r: Region) => `/en/regions/${r.en.enSlug}`,
    base: (r: Region) => `/bolge/${r.slug}`,
    bottomTitle: "Bu bölgede mülk mü arıyorsunuz?",
    bottomText: "Eren Çam ile birebir görüşün — fiyat, yer gösterimi ve gizli portföy için.",
  },
  en: {
    eyebrow: "Area Guide",
    why: "What makes this area stand out",
    suitable: "Who is it for?",
    listings: (name: string) => `Our ${name} Portfolio`,
    emptyTitle: "No listing published right now",
    emptyText:
      "We share options in this area from our private portfolio in a one-to-one conversation. Tell us what you are looking for and we will contact you first when a suitable property appears.",
    waText: (name: string) => `Hello, I would like information about properties in ${name}.`,
    cta: "Ask on WhatsApp",
    faq: "Frequently Asked Questions",
    commonFaq: "How can I find out the prices?",
    commonFaqA:
      "We do not publish prices openly; they are shared only in a one-to-one conversation. Just message us on WhatsApp.",
    other: "Other Areas",
    guideLink: ["/en/guides/cesme-areas-compared", "Read our guide comparing the areas →"],
    home: "Home",
    regionsCrumb: "Areas",
    switch: (r: Region) => `/bolge/${r.slug}`,
    base: (r: Region) => `/en/regions/${r.en.enSlug}`,
    bottomTitle: "Looking for a property in this area?",
    bottomText: "Talk to Eren Çam directly for prices, viewings and our private portfolio.",
  },
} as const;

export function RegionView({ region, lang, listings }: { region: Region; lang: Lang; listings?: readonly BelmontListing[] }) {
  const t = L[lang];
  const c = lang === "tr" ? region.tr : region.en;
  const items = listingsOfRegion(region, listings);
  const faqs = [...c.faqs, { q: t.commonFaq, a: t.commonFaqA }];
  const wa = `https://wa.me/${BELMONT_WHATSAPP}?text=${encodeURIComponent(t.waText(region.name))}`;

  const crumbs =
    lang === "tr"
      ? [
          { name: "Belmont Gayrimenkul", path: "/" },
          { name: "Bölgeler", path: "/#bolgeler" },
          { name: c.h1, path: t.base(region) },
        ]
      : [
          { name: "Belmont Real Estate", path: "/en" },
          { name: "Areas", path: "/en#areas" },
          { name: c.h1, path: t.base(region) },
        ];

  return (
    <main className="pg" lang={lang}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([breadcrumbJsonLd(crumbs), faqJsonLd(faqs)]) }} />
      <PageNav lang={lang} switchHref={t.switch(region)} />

      <header className="pg-hero">
        <div className="wrap">
          <nav className="pg-crumbs" aria-label="breadcrumb">
            <Link href={lang === "tr" ? "/" : "/en"}>{t.home}</Link>
            <span>/</span>
            <Link href={lang === "tr" ? "/#bolgeler" : "/en#areas"}>{t.regionsCrumb}</Link>
            <span>/</span>
            <b>{region.name}</b>
          </nav>
          <p className="eyebrow">
            {t.eyebrow} · {c.kicker}
          </p>
          <h1>{c.h1}</h1>
          <p className="pg-lead">{c.lead}</p>
        </div>
      </header>

      <section className="pg-sec">
        <div className="wrap pg-two">
          <div className="pg-prose">
            {c.paragraphs.map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
            <h2>{t.suitable}</h2>
            <p>{c.suitable}</p>
          </div>
          <aside className="pg-aside">
            <h2>{t.why}</h2>
            <ul>
              {c.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            <Link className="all-link" href={t.guideLink[0]}>
              {t.guideLink[1]}
            </Link>
          </aside>
        </div>
      </section>

      <section className="pg-sec pg-sec-alt">
        <div className="wrap">
          <h2 className="pg-h2">{t.listings(region.name)}</h2>
          {items.length ? (
            <div className="pg-grid">
              {items.map((l) => (
                <MiniCard key={l.slug} listing={l} lang={lang} />
              ))}
            </div>
          ) : (
            <div className="pg-empty">
              <h3>{t.emptyTitle}</h3>
              <p>{t.emptyText}</p>
              <a className="btn btn-terra" href={wa} target="_blank" rel="noopener">
                <WaIcon /> {t.cta}
              </a>
            </div>
          )}
        </div>
      </section>

      <Faq items={faqs} title={t.faq} />

      <section className="pg-sec pg-others">
        <div className="wrap">
          <h2 className="pg-h2">{t.other}</h2>
          <div className="pg-chips">
            {REGIONS.filter((r) => r.slug !== region.slug).map((r) => (
              <Link key={r.slug} href={t.base(r)}>
                {r.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="ld-bottom">
        <div className="wrap">
          <h2>{t.bottomTitle}</h2>
          <p>{t.bottomText}</p>
          <div className="ld-ctas">
            <a className="btn btn-terra" href={wa} target="_blank" rel="noopener">
              <WaIcon /> {t.cta}
            </a>
          </div>
        </div>
      </section>

      <PageFooter lang={lang} />
    </main>
  );
}
