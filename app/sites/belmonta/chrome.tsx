import Link from "next/link";

import {
  AGENCY_INSTAGRAM,
  BELMONT_INSTAGRAM,
  BELMONT_INSTAGRAM_HANDLE,
  BELMONT_OFFICE_ADDRESS,
  BELMONT_SAHIBINDEN_STORE,
  BELMONT_WHATSAPP_DISPLAY,
  BELMONT_YETKI_NO,
  waLink,
} from "@/lib/sites/belmonta/listings";

/* [belmonta] Alt sayfaların (bölge, rehber, İngilizce) ortak üst/alt çerçevesi.
   Sunucu bileşenidir; ana sayfadaki nav/footer görünümünü taşır. */

export type Lang = "tr" | "en";

export function Monogram({ size = 46 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 240 240" aria-hidden="true">
      <circle cx={120} cy={120} r={112} fill="none" stroke="#CBB696" strokeWidth={5} />
      <circle cx={120} cy={120} r={98} fill="none" stroke="#CBB696" strokeWidth={2} opacity={0.5} />
      <path d="M 72 142 A 48 48 0 0 1 168 142" stroke="#CBB696" strokeWidth={5} fill="none" opacity={0.9} />
      <line x1={46} y1={142} x2={194} y2={142} stroke="#CBB696" strokeWidth={5} />
      <line x1={80} y1={160} x2={160} y2={160} stroke="#CBB696" strokeWidth={4} opacity={0.55} />
      <text x={120} y={136} textAnchor="middle" fontFamily="var(--bm-didone)" fontWeight={600} fontSize={86} fill="#F4EDE2">
        B
      </text>
    </svg>
  );
}

export function WaIcon({ size = 15 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.7 14.9L2 22l5.3-1.4A10 10 0 1 0 12 2Zm0 2a8 8 0 1 1-4.1 14.9l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 0 1 12 4Zm-3 3.8c-.2 0-.5 0-.7.3-.2.3-.9.9-.9 2.1 0 1.2.9 2.4 1 2.6.1.2 1.8 2.9 4.5 3.9 2.2.9 2.7.7 3.1.7.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3l-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.3 0-.4.1-.6l.6-.7c.2-.2.2-.4.1-.6l-.8-1.9c-.2-.5-.4-.5-.6-.5Z" />
    </svg>
  );
}

const T = {
  tr: {
    home: "/",
    portfolio: ["/#portfoy", "Portföy"],
    regions: ["/#bolgeler", "Bölgeler"],
    guides: ["/rehber", "Rehber"],
    about: ["/#hakkinda", "Hakkımızda"],
    switchTo: ["/en", "EN", "Switch to English"],
    wa: "WhatsApp",
    tagline: "Luxury Real Estate · Çeşme",
    blurb: "Ege'nin üst segment gayrimenkul portföyü. Gizlilik, güven ve uçtan uca yönetilen satış deneyimi.",
    explore: "Keşfet",
    contact: "İletişim",
    store: "Sahibinden Mağazası",
    permit: "Yetki Belge No",
    rights: "© 2026 Belmont Gayrimenkul · Tüm hakları saklıdır.",
    design: "Tasarım",
    waAria: "WhatsApp ile iletişim",
  },
  en: {
    home: "/en",
    portfolio: ["/en#portfolio", "Portfolio"],
    regions: ["/en#areas", "Areas"],
    guides: ["/en/guides", "Guides"],
    about: ["/en#about", "About"],
    switchTo: ["/", "TR", "Türkçe'ye geç"],
    wa: "WhatsApp",
    tagline: "Luxury Real Estate · Çeşme",
    blurb: "Premium real estate on the Aegean coast. Discretion, trust and a fully managed sales experience.",
    explore: "Explore",
    contact: "Contact",
    store: "Sahibinden Store",
    permit: "Licence No",
    rights: "© 2026 Belmont Real Estate · All rights reserved.",
    design: "Design",
    waAria: "Contact us on WhatsApp",
  },
} as const;

export function PageNav({ lang, switchHref }: { lang: Lang; switchHref?: string }) {
  const t = T[lang];
  return (
    <nav className="bm-nav scrolled" aria-label={lang === "tr" ? "Ana menü" : "Main menu"}>
      <Link className="logo" href={t.home}>
        <Monogram />
        <span className="logo-text">
          <b>Belmont</b>
          <small>Luxury Real Estate</small>
        </span>
      </Link>
      <div className="nav-links">
        <Link href={t.portfolio[0]}>{t.portfolio[1]}</Link>
        <Link href={t.regions[0]}>{t.regions[1]}</Link>
        <Link href={t.guides[0]}>{t.guides[1]}</Link>
        <Link className="nav-lang" href={switchHref ?? t.switchTo[0]} hrefLang={lang === "tr" ? "en" : "tr"} lang={lang === "tr" ? "en" : "tr"} title={t.switchTo[2]}>
          {t.switchTo[1]}
        </Link>
        <a className="nav-wa" href={waLink()} target="_blank" rel="noopener">
          {t.wa}
        </a>
      </div>
    </nav>
  );
}

export function PageFooter({ lang }: { lang: Lang }) {
  const t = T[lang];
  return (
    <>
      <footer className="bm-footer" id="iletisim">
        <div className="foot-grid">
          <Monogram size={110} />
          <div className="foot-brand">
            <span className="logo-text">
              <b style={{ fontSize: "1.3rem" }}>Belmont</b>
              <small>{t.tagline}</small>
            </span>
            <p style={{ color: "rgba(244,237,226,.6)", fontSize: ".9rem", maxWidth: "30rem" }}>{t.blurb}</p>
          </div>
          <div className="foot-col">
            <h4>{t.explore}</h4>
            <Link href={t.portfolio[0]}>{t.portfolio[1]}</Link>
            <Link href={t.regions[0]}>{t.regions[1]}</Link>
            <Link href={t.guides[0]}>{t.guides[1]}</Link>
            <Link href={t.about[0]}>{t.about[1]}</Link>
          </div>
          <div className="foot-col">
            <h4>{t.contact}</h4>
            <a href={waLink()} target="_blank" rel="noopener">
              WhatsApp · {BELMONT_WHATSAPP_DISPLAY}
            </a>
            <a href={BELMONT_INSTAGRAM} target="_blank" rel="noopener">
              Instagram · {BELMONT_INSTAGRAM_HANDLE}
            </a>
            <a href={BELMONT_SAHIBINDEN_STORE} target="_blank" rel="noopener">
              {t.store}
            </a>
            <span>{BELMONT_OFFICE_ADDRESS}</span>
            <span>
              {t.permit}: {BELMONT_YETKI_NO}
            </span>
          </div>
        </div>
        <div className="foot-bottom">
          <span>{t.rights}</span>
          <span>
            {t.design}:{" "}
            <a href={AGENCY_INSTAGRAM} target="_blank" rel="noopener">
              MB Digital Boost
            </a>
          </span>
        </div>
      </footer>
      <a className="wa-float" href={waLink()} target="_blank" rel="noopener" aria-label={t.waAria}>
        <span style={{ color: "#F4EDE2" }}>
          <WaIcon size={26} />
        </span>
      </a>
    </>
  );
}
