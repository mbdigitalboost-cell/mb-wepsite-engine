import Link from "next/link";

import { PageFooter, PageNav, WaIcon, type Lang } from "./chrome";
import { Faq } from "./page-parts";
import { GUIDES_EN, GUIDES_TR, type Guide } from "@/lib/sites/belmonta/guides";
import { faqJsonLd } from "@/lib/sites/belmonta/faq";
import { BELMONT_WHATSAPP } from "@/lib/sites/belmonta/listings";
import { articleJsonLd, breadcrumbJsonLd, jsonLdString } from "@/lib/sites/belmonta/seo";

/* [belmonta] Rehber yazısı gövdesi (TR ve EN) ve rehber dizin sayfası. */

export const guidePath = (g: Guide) => (g.lang === "tr" ? `/rehber/${g.slug}` : `/en/guides/${g.slug}`);

const L = {
  tr: {
    eyebrow: "Rehber",
    minutes: (n: number) => `${n} dk okuma`,
    faq: "Sık Sorulan Sorular",
    note: "Bu yazı genel bilgilendirme amaçlıdır; hukuki ya da mali tavsiye değildir. Kararınızdan önce uzman görüşü alın.",
    other: "Diğer Rehberler",
    ctaTitle: "Sorularınız mı var?",
    ctaText: "Eren Çam ile birebir görüşün; ihtiyacınıza uygun mülkleri birlikte planlayalım.",
    cta: "WhatsApp'tan Yazın",
    waText: "Merhaba, rehber yazılarınızı okudum ve bilgi almak istiyorum.",
    home: "Ana Sayfa",
    guides: "Rehber",
    indexTitle: "Çeşme Emlak Rehberi",
    indexLead: "Çeşme'de villa alırken doğru kararı vermenize yardımcı olan kısa ve net rehberler.",
    read: "Oku →",
  },
  en: {
    eyebrow: "Guide",
    minutes: (n: number) => `${n} min read`,
    faq: "Frequently Asked Questions",
    note: "This article is for general information only and is not legal or financial advice. Please consult a professional before deciding.",
    other: "More Guides",
    ctaTitle: "Have questions?",
    ctaText: "Talk to Eren Çam directly and let's plan the properties that fit your needs.",
    cta: "Message us on WhatsApp",
    waText: "Hello, I read your guide and would like more information.",
    home: "Home",
    guides: "Guides",
    indexTitle: "Çeşme Real Estate Guides",
    indexLead: "Short, clear guides to help you decide well when buying a villa in Çeşme.",
    read: "Read →",
  },
} as const;

export function GuideView({ guide }: { guide: Guide }) {
  const lang: Lang = guide.lang;
  const t = L[lang];
  const list = lang === "tr" ? GUIDES_TR : GUIDES_EN;
  const wa = `https://wa.me/${BELMONT_WHATSAPP}?text=${encodeURIComponent(t.waText)}`;
  const path = guidePath(guide);
  const trPath = lang === "tr" ? path : guide.alternateSlug ? `/rehber/${guide.alternateSlug}` : "/rehber";
  const enPath = lang === "en" ? path : (GUIDES_EN.find((g) => g.alternateSlug === guide.slug) ? `/en/guides/${GUIDES_EN.find((g) => g.alternateSlug === guide.slug)!.slug}` : "/en/guides");
  const switchHref = lang === "tr" ? enPath : trPath;

  const crumbs = [
    { name: lang === "tr" ? "Belmont Gayrimenkul" : "Belmont Real Estate", path: lang === "tr" ? "/" : "/en" },
    { name: t.guides, path: lang === "tr" ? "/rehber" : "/en/guides" },
    { name: guide.title, path },
  ];

  return (
    <main className="pg" lang={lang}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdString([
            breadcrumbJsonLd(crumbs),
            articleJsonLd({ title: guide.title, description: guide.metaDescription, path, lang, published: guide.published }),
            faqJsonLd(guide.faqs),
          ]),
        }}
      />
      <PageNav lang={lang} switchHref={switchHref} />

      <header className="pg-hero">
        <div className="wrap">
          <nav className="pg-crumbs" aria-label="breadcrumb">
            <Link href={lang === "tr" ? "/" : "/en"}>{t.home}</Link>
            <span>/</span>
            <Link href={lang === "tr" ? "/rehber" : "/en/guides"}>{t.guides}</Link>
          </nav>
          <p className="eyebrow">
            {t.eyebrow} · {t.minutes(guide.readingMinutes)}
          </p>
          <h1>{guide.title}</h1>
          <p className="pg-lead">{guide.lead}</p>
        </div>
      </header>

      <section className="pg-sec">
        <article className="wrap pg-article">
          {guide.sections.map((s) => (
            <div key={s.h} className="pg-art-sec">
              <h2>{s.h}</h2>
              {s.p.map((p) => (
                <p key={p.slice(0, 40)}>{p}</p>
              ))}
              {s.list ? (
                <ul>
                  {s.list.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
          <p className="pg-note">{t.note}</p>
        </article>
      </section>

      <Faq items={guide.faqs} title={t.faq} />

      <section className="pg-sec pg-others">
        <div className="wrap">
          <h2 className="pg-h2">{t.other}</h2>
          <div className="pg-chips">
            {list
              .filter((g) => g.slug !== guide.slug)
              .map((g) => (
                <Link key={g.slug} href={guidePath(g)}>
                  {g.title}
                </Link>
              ))}
          </div>
        </div>
      </section>

      <section className="ld-bottom">
        <div className="wrap">
          <h2>{t.ctaTitle}</h2>
          <p>{t.ctaText}</p>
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

export function GuideIndexView({ lang }: { lang: Lang }) {
  const t = L[lang];
  const list = lang === "tr" ? GUIDES_TR : GUIDES_EN;
  return (
    <main className="pg" lang={lang}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdString(
            breadcrumbJsonLd([
              { name: lang === "tr" ? "Belmont Gayrimenkul" : "Belmont Real Estate", path: lang === "tr" ? "/" : "/en" },
              { name: t.guides, path: lang === "tr" ? "/rehber" : "/en/guides" },
            ]),
          ),
        }}
      />
      <PageNav lang={lang} switchHref={lang === "tr" ? "/en/guides" : "/rehber"} />
      <header className="pg-hero">
        <div className="wrap">
          <p className="eyebrow">{t.eyebrow}</p>
          <h1>{t.indexTitle}</h1>
          <p className="pg-lead">{t.indexLead}</p>
        </div>
      </header>
      <section className="pg-sec">
        <div className="wrap pg-guides">
          {list.map((g) => (
            <Link key={g.slug} className="pg-guide-card" href={guidePath(g)}>
              <small>{t.minutes(g.readingMinutes)}</small>
              <h2>{g.title}</h2>
              <p>{g.metaDescription}</p>
              <span className="all-link">{t.read}</span>
            </Link>
          ))}
        </div>
      </section>
      <PageFooter lang={lang} />
    </main>
  );
}
