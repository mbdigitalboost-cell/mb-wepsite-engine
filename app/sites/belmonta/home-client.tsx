"use client";

/**
 * [belmonta] Ana sayfa — Cowork'te onaylanan "Karanlık Lüks" mockup'ının
 * Next.js portu (v1). Koyu sinematik hero + fildişi gövde; kiralık/satılık
 * sekmeli portföy, FİYATSIZ kartlar, her ilanda WhatsApp + sahibinden.
 * Hero sahnesi şimdilik çizim (SVG); fotogerçek villa drone videosu
 * (Google Flow) hazır olduğunda .hero-scene içine <video> olarak girer.
 */

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import {
  AGENCY_INSTAGRAM,
  BELMONT_INSTAGRAM,
  BELMONT_INSTAGRAM_HANDLE,
  BELMONT_OFFICE_ADDRESS,
  BELMONT_SAHIBINDEN_STORE,
  BELMONT_YETKI_NO,
  BELMONT_WHATSAPP,
  BELMONT_WHATSAPP_DISPLAY,
  LATIN_NAME_PARTS,
  listingDistricts,
  listingType,
  PROPERTY_TYPES,
  sahibindenLink,
  waLink,
  type BelmontListing,
  type ListingStatus,
  type PropertyType,
} from "@/lib/sites/belmonta/listings";

/* ---------- küçük parçalar ---------- */

function WaIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.5 14.1c-.2.6-1.2 1.2-1.7 1.2-.4.1-1 .1-1.6-.1-.4-.1-.9-.3-1.5-.6-2.6-1.1-4.3-3.8-4.4-4-.1-.2-1.1-1.4-1.1-2.7 0-1.3.7-1.9.9-2.2.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5.2.6.8 1.9.8 2 .1.1.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l1-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.6.3 0 .2 0 .7-.2 1.2Z" />
    </svg>
  );
}

/** Nav/footer monogramı: B + ufuk çizgisi + güneş yayı (marka kiti). */
function Monogram({ size = 46 }: { size?: number }) {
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

/** Dönen mühür rozeti (hero köşesi). */
function SealBadge() {
  return (
    <svg className="hero-badge" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <path id="bm-badge-circ" d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" />
      </defs>
      <circle cx={60} cy={60} r={58} fill="rgba(20,18,16,.55)" />
      <circle cx={60} cy={60} r={57} fill="none" stroke="#CBB696" strokeWidth={0.8} />
      <circle cx={60} cy={60} r={34} fill="none" stroke="#CBB696" strokeWidth={0.5} opacity={0.6} />
      <text fontFamily="var(--bm-sans)" fontSize={9.5} letterSpacing={2.8} fill="#CBB696">
        <textPath href="#bm-badge-circ">BELMONT · LUXURY REAL ESTATE · ÇEŞME · </textPath>
      </text>
      <text x={60} y={70} textAnchor="middle" fontFamily="var(--bm-didone)" fontSize={28} fill="#F4EDE2">
        B
      </text>
    </svg>
  );
}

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

/* ---------- ilan kartı ---------- */

function ListingCard({ listing }: { listing: BelmontListing }) {
  const statusLabel = listing.status === "satilik" ? "Satılık" : "Kiralık";
  const sahibinden = sahibindenLink(listing);
  return (
    <article className="card">
      <div className="card-art">
        {/* Gerçek kapak fotoğrafı (public/sites/belmonta/ilan) — tıklayınca detay */}
        <Link href={`/ilan/${listing.slug}`} className="card-art-link" aria-label={`${listing.title} detayları`}>
          <img src={listing.cover} alt={`${listing.title} — ${listing.district}`} loading="lazy" />
        </Link>
        <span className="card-tag">{listing.tag}</span>
        <span className="card-pno">{listing.portfolioNo}</span>
        <Link href={`/ilan/${listing.slug}`} className="card-go" aria-label={`${listing.title} detayları`} tabIndex={-1}>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="card-body">
        <p className="card-loc">
          <DistrictText district={listing.district} /> · {statusLabel}
        </p>
        <h3><Link href={`/ilan/${listing.slug}`}>{listing.title}</Link></h3>
        <div className="card-specs">
          {listing.specs.slice(0, 4).map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      </div>
      <div className="card-actions">
        <a className="btn btn-terra" href={waLink(listing.title, listing.portfolioNo)} target="_blank" rel="noopener">
          WhatsApp&apos;tan Sor
        </a>
        {sahibinden ? (
          <a className="btn btn-ghost" href={sahibinden} target="_blank" rel="noopener">
            Sahibinden&apos;de Gör
          </a>
        ) : null}
        <Link className="card-detail" href={`/ilan/${listing.slug}`}>
          Detaylar →
        </Link>
      </div>
    </article>
  );
}

/* ---------- sayfa ---------- */

type Filter = "all" | ListingStatus;

export default function HomeClient({ listings }: { listings: readonly BelmontListing[] }) {
  const LISTINGS = listings;
  const [filter, setFilter] = useState<Filter>("all");
  const [district, setDistrict] = useState<string>("all");
  const [ptype, setPtype] = useState<"all" | PropertyType>("all");
  // Hero altındaki arama çubuğunun taslak seçimleri; "İlan Ara"ya basılınca portföy filtresine uygulanır.
  const [qStatus, setQStatus] = useState<Filter>("satilik");
  const [qType, setQType] = useState<"all" | PropertyType>("all");
  const [qDistrict, setQDistrict] = useState<string>("all");

  const runSearch = () => {
    setFilter(qStatus);
    setPtype(qType);
    setDistrict(qDistrict);
    document.getElementById("portfoy")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => navRef.current?.classList.toggle("scrolled", window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const visible = LISTINGS.filter(
    (l) =>
      (filter === "all" || l.status === filter) &&
      (district === "all" || l.district.startsWith(district)) &&
      (ptype === "all" || listingType(l) === ptype),
  );

  return (
    <>
      <nav className="bm-nav" ref={navRef}>
        <Link className="logo" href="/">
          <Monogram />
          <span className="logo-text">
            <b>Belmont</b>
            <small>Luxury Real Estate</small>
          </span>
        </Link>
        <div className="nav-links">
          <a href="#portfoy">Portföy</a>
          <a href="#hakkinda">Hakkımızda</a>
          <a href="#bolgeler">Bölgeler</a>
          <a href="#sat">Evinizi Satalım</a>
          <Link href="/rehber">Rehber</Link>
          <Link className="nav-lang" href="/en" hrefLang="en" lang="en" title="Switch to English">
            EN
          </Link>
          <a className="nav-wa" href={waLink()} target="_blank" rel="noopener">
            WhatsApp
          </a>
        </div>
      </nav>

      {/* ============ HERO ============ */}
      <header className="hero" id="top">
        <div className="hero-scene" aria-hidden="true">
          {/* Fotogerçek villa drone turu — Google Flow (2026-12-07), Belmont imza villası.
              Dosya: public/sites/belmonta/hero-villa.mp4 (1080p yükseltilmiş, 10 sn, h264, sessiz).
              Temiz adres /hero-villa.mp4 proxy'de içeriye rewrite edilir. */}
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster="/sites/belmonta/hero-villa-poster.jpg"
            src="/hero-villa.mp4"
          />
        </div>
        <div className="hero-shade" />
        <SealBadge />
        <div className="hero-inner">
          <p className="hero-collection">
            <i /> <span lang="en">Belmont Private Collection</span> <i />
          </p>
          <h1>
            Çeşme&apos;nin Seçkin
            <br />
            Yaşam Alanları
          </h1>
          <p className="lead">
            Ege&apos;nin en değerli koylarında, özenle seçilmiş satılık ve kiralık mülkler. Belmont, gizlilik ve güvenle
            yürütülen uçtan uca bir gayrimenkul deneyimi sunar.
          </p>
          <p className="hero-sign">Seçkin mülkler, sessiz satışlar — yalnızca Belmont güvencesiyle.</p>
          <div className="hero-ctas">
            <a className="btn btn-terra" href="#portfoy">
              Portföyü Keşfedin
            </a>
            <a className="btn btn-ghost-ivory" href={waLink()} target="_blank" rel="noopener">
              <WaIcon />
              WhatsApp&apos;tan Ulaşın
            </a>
          </div>
        </div>
      </header>

      {/* ============ İLAN ARAMA (hero altı) ============ */}

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((k) => (
            <span key={k}>
              Mamurbaba <i>·</i> Alaçatı <i>·</i> Boyalık <i>·</i> Paşalimanı <i>·</i> Çiftlikköy <i>·</i> Ovacık <i>·</i> Şifne <i>·</i>&nbsp;
            </span>
          ))}
        </div>
      </div>

      <section className="searchband" aria-label="İlan ara">
        <div className="wrap">
          <form
            className="sbox"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch();
            }}
          >
            <div className="sbox-tabs" role="tablist">
              {(
                [
                  ["satilik", "Satılık"],
                  ["kiralik", "Kiralık"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={qStatus === value}
                  className={qStatus === value ? "on" : ""}
                  onClick={() => setQStatus(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="sbox-row">
              <label>
                <span>Mülk Türü</span>
                <select value={qType} onChange={(e) => setQType(e.target.value as "all" | PropertyType)}>
                  <option value="all">Tümü</option>
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Bölge</span>
                <select value={qDistrict} onChange={(e) => setQDistrict(e.target.value)}>
                  <option value="all">Tüm Bölgeler</option>
                  {listingDistricts(LISTINGS).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="btn btn-terra sbox-go">
                İlan Ara <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* ============ HAKKIMIZDA ============ */}
      <section id="hakkinda">
        <div className="wrap state-grid">
          <h2>
            Belmont&apos;un Arkasındaki İsim:
            <br />
            <em>Eren Çam</em>
          </h2>
          <div className="col">
            <p className="lead">
              Belmont Real Estate Investments&apos;ın kurucusu ve başkanı Eren Çam, İzmir–Çeşme&apos;de seçkin mülklerin
              alıcılarını ve satıcılarını temsil ediyor. Belmont çatısı altında bölgenin en lüks ve en doğru
              yatırımlarını listeleyerek alıcılar ve satıcılar için en uygun eşleşmeleri kuruyor.
            </p>
            <p className="lead">
              Başarı merdivenlerini tek başına tırmanarak bugünlere gelen Eren Çam; yılların tecrübesi ve işine olan
              sevgisiyle, Çeşme&apos;de yatırım yapacakların güvenle danıştığı bir gayrimenkul uzmanı haline geldi.
            </p>
            <a className="all-link" href="#portfoy">
              Portföyü Keşfedin →
            </a>
          </div>
        </div>
      </section>

      {/* ============ PORTFÖY ============ */}
      <section id="portfoy" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="sec-head">
            <div className="left">
              <p className="eyebrow">Seçkin Portföy</p>
              <h2>Satılık &amp; Kiralık Mülkler</h2>
            </div>
            <div className="pfilters">
              {/* Sağ üst filtreleme: bölge + durum (kullanıcı isteği 2026-12-08) */}
              <select
                className="pselect"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                aria-label="Bölgeye göre filtrele"
              >
                <option value="all">Tüm Bölgeler</option>
                {listingDistricts(LISTINGS).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                className="pselect"
                value={ptype}
                onChange={(e) => setPtype(e.target.value as "all" | PropertyType)}
                aria-label="Mülk türüne göre filtrele"
              >
                <option value="all">Tüm Türler</option>
                {PROPERTY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <div className="ptabs">
                {(
                  [
                    ["all", "Tümü"],
                    ["satilik", "Satılık"],
                    ["kiralik", "Kiralık"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`ptab${filter === value ? " on" : ""}`}
                    onClick={() => {
                      setFilter(value);
                      setDistrict("all");
                      setPtype("all");
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <a className="all-link" href={BELMONT_SAHIBINDEN_STORE} target="_blank" rel="noopener">
                Sahibinden Mağazamız →
              </a>
            </div>
          </div>
          <div className="cards">
            {visible.map((listing) => (
              <ListingCard key={listing.slug} listing={listing} />
            ))}
          </div>
          {visible.length === 0 ? (
            <div className="empty-cat">
              <p className="eyebrow">Kiralık Portföy</p>
              <h3>Seçkin kiralık mülklerimiz hazırlanıyor</h3>
              <p>Aradığınız özellikleri bize iletin — portföye girmeden önce size haber verelim.</p>
              <a className="btn btn-terra" href={waLink()} target="_blank" rel="noopener">
                WhatsApp&apos;tan İletin
              </a>
            </div>
          ) : null}
        </div>
      </section>

      {/* ============ DANIŞMAN ============ */}
      <section className="consult" aria-label="Danışmanla görüşün">
        <div className="consult-inner">
          <p className="eyebrow">Birebir Danışmanlık</p>
          <h2>
            Size uygun mülkü <em>birlikte</em> netleştirelim.
          </h2>
          <p className="lead">
            Bütçenizi, bölge tercihinizi ve beklentilerinizi paylaşın; portföyümüzden size en doğru seçenekleri
            gizlilik içinde hazırlayalım.
          </p>
          <div className="consult-ctas">
            <a className="btn btn-cream" href={waLink()} target="_blank" rel="noopener">
              Danışmanla Görüşün <span aria-hidden="true">→</span>
            </a>
            <a className="btn btn-ghost-ivory" href="tel:+905324028529">
              Hemen Arayın
            </a>
          </div>
        </div>
      </section>

      {/* ============ GİZLİ PORTFÖY ============ */}
      {/* Kullanıcı (2026-12-08): kare kutucuklar kalsın; metin tek paragraf, buton tek. */}
      <section className="hidden-sec">
        <div className="wrap">
          <div className="sec-head">
            <div className="left">
              <p className="eyebrow">Off-Market</p>
              <h2>Gizli Portföy</h2>
            </div>
            <p className="lead" style={{ maxWidth: "30rem" }}>
              Portföyümüzdeki bazı seçkin mülkler, sahiplerinin gizlilik talebi nedeniyle hiçbir platformda ilana
              çıkmaz. Bu mülkleri kısa bir tanışma görüşmesinin ardından, yalnızca size uygun olanlarla sınırlı
              olarak paylaşıyoruz.
            </p>
          </div>
          {/* Kullanıcı (2026-12-08 19:53): tek kutu, içinde bölgeler. */}
          <Link className="hcard hcard-single" href="/gizli-portfoy" aria-label="Gizli Portföy: erişim kodu ile giriş" prefetch={false}>
            <svg viewBox="0 0 1200 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
              <rect width={1200} height={400} fill="#2A1C12" />
              <rect y={230} width={1200} height={170} fill="#14100C" />
              <rect x={760} y={160} width={300} height={70} fill="#0F0C09" />
              <g fill="#E8A769">
                <rect x={790} y={176} width={30} height={38} />
                <rect x={845} y={176} width={30} height={38} />
                <rect x={900} y={176} width={30} height={38} />
                <rect x={955} y={176} width={30} height={38} />
              </g>
            </svg>
            <div className="lock">
              <span className="lock-ring">
                <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4}>
                  <rect x={5} y={11} width={14} height={9} rx={1} />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
              </span>
              <p>Mamurbaba · Alaçatı · Boyalık · Paşalimanı · Çiftlikköy · Ovacık · Şifne</p>
              <small>Yalnızca Davetle</small>
              <span className="hcard-enter">
                Gizli Portföy Girişi
                <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </div>
          </Link>
          <div className="hidden-cta">
            <p className="hidden-cta-note">Giriş kodunuz yok mu?</p>
            <a
              className="btn btn-terra"
              href={`https://wa.me/${BELMONT_WHATSAPP}?text=${encodeURIComponent("Merhaba, gizli portföy için erişim kodu almak istiyorum.")}`}
              target="_blank"
              rel="noopener"
            >
              Kod Talep Edin
            </a>
          </div>
        </div>
      </section>

      {/* ============ NEDEN BELMONT ============ */}
      <section className="why" id="neden">
        <div className="wrap">
          <div className="sec-head">
            <div className="left">
              <p className="eyebrow">Neden Belmont</p>
              <h2>Lüks, Detaylarda Gizlidir</h2>
            </div>
          </div>
          <div className="pillars">
            {(
              [
                [
                  "I",
                  "Yerel Uzmanlık",
                  "Çeşme ve Alaçatı'nın her koyunu, her mahallesini ve gerçek piyasa değerlerini yakından biliriz. Doğru mülkü doğru değerle buluştururuz.",
                ],
                [
                  "II",
                  "Gizlilik & Güven",
                  "Üst segment gayrimenkulde gizlilik esastır. Alıcı ve satıcılarımızın tüm süreçleri kesin bir mahremiyet anlayışıyla yürütülür.",
                ],
                [
                  "III",
                  "Uçtan Uca Süreç",
                  "Keşif ve değerlemeden tapu devrine kadar tüm süreç Belmont tarafından yönetilir. Siz sadece kararınızı verirsiniz.",
                ],
              ] as const
            ).map(([num, title, text]) => (
              <div className="pillar" key={num}>
                <span className="num">{num}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ SÜREÇ ============ */}
      <section>
        <div className="wrap">
          <div className="sec-head">
            <div className="left">
              <p className="eyebrow">Süreç</p>
              <h2>Dört Adımda Belmont</h2>
            </div>
          </div>
          <div className="steps">
            {(
              [
                [
                  "01",
                  "Tanışma & Keşif",
                  "Beklentinizi dinler, yaşam tarzınıza ve yatırım hedefinize uygun seçkiyi hazırlarız. İlk görüşme WhatsApp üzerinden, dakikalar içinde başlar.",
                ],
                [
                  "02",
                  "Özel Sunum",
                  "Seçilen mülkleri size özel bir sunumla, dilerseniz yerinde gezdirerek tanıtırız. Her detay — tapu durumu, imar, gerçek değer — masaya gelir.",
                ],
                [
                  "03",
                  "Müzakere & Anlaşma",
                  "Pazarlık ve sözleşme sürecini sizin adınıza, gizlilik içinde yürütürüz. İki taraf için de adil, net ve güvenli bir zemin kurarız.",
                ],
                [
                  "04",
                  "Tapu & Sonrası",
                  "Tapu devrinden anahtar teslimine kadar yanınızdayız. Satış sonrasında da — tadilat, kiralama, yönetim — Belmont tek muhatabınız kalır.",
                ],
              ] as const
            ).map(([num, title, text]) => (
              <div className="step" key={num}>
                <span className="num">{num}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ BÖLGELER ============ */}
      <section id="bolgeler" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="sec-head">
            <div className="left">
              <p className="eyebrow">Bölgeler</p>
              <h2>Nerede Arıyorsunuz?</h2>
            </div>
          </div>
          <div className="regions">
            {(
              [
                ["Doğa", "Mamurbaba", "Zeytinlikler arasında, geniş arsalı müstakil malikaneler.", "mamurbaba"],
                ["Sahil", "Ilıca", "Deniz manzaralı, elit ve prestijli bir adres; sahile yakın seçkin konutlar.", "ilica"],
                ["Taş Evler", "Alaçatı", "Taş dokulu sokaklarıyla Ege'nin en çok aranan villa bölgesi.", "alacati"],
                ["Huzur", "Boyalık", "Berrak koyuna yakın, sakin ve prestijli bir yaşam.", "boyalik"],
                ["Plaj", "Paşalimanı", "Kumsala yürüme mesafesinde, full deniz manzaralı konutlar.", "pasalimani"],
                ["Manzara", "Çiftlikköy", "Deniz manzaralı yamaçlar, marinaya birkaç dakika.", "ciftlikkoy"],
                ["Köy Dokusu", "Ovacık", "Doğal dokusunu koruyan, sessiz ve huzurlu bir yerleşim.", "ovacik"],
                ["Site Yaşamı", "Şifne", "Sakin koylarıyla seçkin site ve villa yaşamı.", "sifne"],
                ["Deniz Manzarası", "Dalyan", "Geniş arsalı, deniz manzaralı müstakil villalar.", "dalyan"],
                ["Plaja Yakın", "Fenerburnu", "Plaja yakın, full deniz manzaralı geniş villalar.", "fenerburnu"],
              ] as const
            ).map(([kicker, title, text, slug]) => (
              <Link className="region" href={`/bolge/${slug}`} key={title}>
                <small>{kicker}</small>
                <h3>{title}</h3>
                <p>{text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ============ SATICILAR ============ */}
      <section className="seller" id="sat">
        <div className="wrap">
          <div>
            <p className="eyebrow">Satıcılar İçin</p>
            <h2>Mülkünüzü Belmont Güvencesiyle Satışa Çıkarın</h2>
            <p>
              Doğru değerleme, profesyonel görsel üretim ve hedefli pazarlama ile mülkünüz hak ettiği alıcıyla buluşur.
              Süreç boyunca tek muhatabınız Belmont&apos;tur.
            </p>
          </div>
          <a className="btn" href={waLink()} target="_blank" rel="noopener">
            Ücretsiz Değerleme Alın
          </a>
        </div>
      </section>

      {/* ============ INSTAGRAM ============ */}
      <section className="insta">
        <div className="wrap">
          <div className="sec-head">
            <div className="left">
              <p className="eyebrow">Instagram</p>
              <h2>{BELMONT_INSTAGRAM_HANDLE}</h2>
            </div>
            <a className="all-link" href={BELMONT_INSTAGRAM} target="_blank" rel="noopener">
              Takip Edin →
            </a>
          </div>
          <div className="insta-grid">
            {/* Gerçek portföy kareleri (kullanıcı: taslak kareler "berbat" — 2026-12-08) */}
            {[
              ["/sites/belmonta/ilan/ciftlikkoy-deniz-manzarali-villa.jpg", "Çiftlikköy deniz manzaralı villa"],
              ["/sites/belmonta/ilan/mamurbaba-malikane.jpg", "Mamurbaba malikane"],
              ["/sites/belmonta/ilan/alacati-hacimemis-tas-villa.jpg", "Alaçatı taş villa"],
            ].map(([src, alt]) => (
              <a key={src} className="insta-tile" href={BELMONT_INSTAGRAM} target="_blank" rel="noopener">
                <img src={src} alt={alt} loading="lazy" />
                <span className="insta-overlay">Instagram&apos;da Gör</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="bm-footer" id="iletisim">
        <div className="foot-grid">
          <Monogram size={110} />
          <div className="foot-brand">
            <span className="logo-text">
              <b style={{ fontSize: "1.3rem" }}>Belmont</b>
              <small>Luxury Real Estate · Çeşme</small>
            </span>
            <p style={{ color: "rgba(244,237,226,.6)", fontSize: ".9rem", maxWidth: "30rem" }}>
              Ege&apos;nin üst segment gayrimenkul portföyü. Gizlilik, güven ve uçtan uca yönetilen satış deneyimi.
            </p>
          </div>
          <div className="foot-col">
            <h4>Keşfet</h4>
            <a href="#portfoy">Portföy</a>
            <a href="#hakkinda">Hakkımızda</a>
            <a href="#bolgeler">Bölgeler</a>
            <a href="#sat">Evinizi Satalım</a>
            <Link href="/rehber">Çeşme Emlak Rehberi</Link>
            <Link href="/en" hrefLang="en" lang="en">
              English
            </Link>
          </div>
          <div className="foot-col">
            <h4>İletişim</h4>
            <a href={waLink()} target="_blank" rel="noopener">
              WhatsApp · {BELMONT_WHATSAPP_DISPLAY}
            </a>
            <a href={BELMONT_INSTAGRAM} target="_blank" rel="noopener">
              Instagram · {BELMONT_INSTAGRAM_HANDLE}
            </a>
            <a href={BELMONT_SAHIBINDEN_STORE} target="_blank" rel="noopener">
              Sahibinden Mağazası
            </a>
            <span>{BELMONT_OFFICE_ADDRESS}</span>
            <span>Yetki Belge No: {BELMONT_YETKI_NO}</span>
          </div>
        </div>
        <div className="foot-bottom">
          <span>© 2026 Belmont Gayrimenkul · Tüm hakları saklıdır.</span>
          <span>
            Tasarım: <a href={AGENCY_INSTAGRAM} target="_blank" rel="noopener">MB Digital Boost</a>
          </span>
        </div>
      </footer>

      <a className="wa-float" href={waLink()} target="_blank" rel="noopener" aria-label="WhatsApp ile iletişim">
        <span style={{ color: "#F4EDE2" }}>
          <WaIcon size={26} />
        </span>
      </a>
    </>
  );
}
