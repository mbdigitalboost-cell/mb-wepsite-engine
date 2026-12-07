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
  BELMONT_WHATSAPP_DISPLAY,
  LISTINGS,
  listingDistricts,
  sahibindenLink,
  waLink,
  type BelmontListing,
  type ListingStatus,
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

/* ---------- ilan kartı ---------- */

function ListingCard({ listing }: { listing: BelmontListing }) {
  const statusLabel = listing.status === "satilik" ? "Satılık" : "Kiralık";
  return (
    <article className="card">
      <div className="card-art">
        {/* Gerçek kapak fotoğrafı (public/sites/belmonta/ilan) — tıklayınca detay */}
        <Link href={`/ilan/${listing.slug}`} className="card-art-link" aria-label={`${listing.title} detayları`}>
          <img src={listing.cover} alt={`${listing.title} — ${listing.district}`} loading="lazy" />
        </Link>
        <span className="card-tag">{listing.tag}</span>
        <span className="card-wm">B</span>
      </div>
      <div className="card-body">
        <p className="card-loc">
          {listing.district} · {statusLabel}
        </p>
        <h3><Link href={`/ilan/${listing.slug}`}>{listing.title}</Link></h3>
        <div className="card-specs">
          {listing.specs.map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      </div>
      <div className="card-actions">
        <a className="btn btn-terra" href={waLink(listing.title)} target="_blank" rel="noopener">
          WhatsApp&apos;tan Sor
        </a>
        <a className="btn btn-ghost" href={sahibindenLink(listing)} target="_blank" rel="noopener">
          Sahibinden&apos;de Gör
        </a>
        <Link className="card-detail" href={`/ilan/${listing.slug}`}>
          Detaylar →
        </Link>
      </div>
    </article>
  );
}

/* ---------- sayfa ---------- */

type Filter = "all" | ListingStatus;

export default function HomeClient() {
  const [filter, setFilter] = useState<Filter>("all");
  const [district, setDistrict] = useState<string>("all");

/* Fare-senkron hero: fare yatayda gezdikçe villa videosu İLERİ/GERİ sarılır —
     villa fareyle birlikte döner (video kendi başına oynamaz). Fare 2 sn durunca
     veya hero'dan çıkınca yavaş otomatik oynatmaya döner. Dokunmatik ve
     prefers-reduced-motion'da düz autoplay loop. Transform YOK → görüntü net. */
  const heroRef = useRef<HTMLElement | null>(null);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const heroTargetT = useRef(0);
  const heroRaf = useRef(0);
  const heroIdleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heroScrubbing = useRef(false);

  const heroMotionOff = () =>
    typeof window !== "undefined" &&
    (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      window.matchMedia("(pointer: coarse)").matches);

  const heroTick = () => {
    const video = heroVideoRef.current;
    if (!video || !heroScrubbing.current) {
      heroRaf.current = 0;
      return;
    }
    const diff = heroTargetT.current - video.currentTime;
    if (Math.abs(diff) > 0.02) {
      video.currentTime = video.currentTime + diff * 0.14;
      heroRaf.current = requestAnimationFrame(heroTick);
    } else {
      heroRaf.current = 0;
    }
  };

  const heroResume = () => {
    heroScrubbing.current = false;
    heroVideoRef.current?.play().catch(() => {});
  };

  const onHeroMouseMove = (e: ReactMouseEvent<HTMLElement>) => {
    if (heroMotionOff()) return;
    const el = heroRef.current;
    const video = heroVideoRef.current;
    if (!el || !video || !video.duration) return;
    const r = el.getBoundingClientRect();
    const x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
    heroTargetT.current = x * (video.duration - 0.05);
    if (!heroScrubbing.current) {
      heroScrubbing.current = true;
      video.pause();
    }
    if (!heroRaf.current) heroRaf.current = requestAnimationFrame(heroTick);
    if (heroIdleTimer.current) clearTimeout(heroIdleTimer.current);
    heroIdleTimer.current = setTimeout(heroResume, 2000);
  };

  const onHeroMouseLeave = () => {
    if (heroIdleTimer.current) clearTimeout(heroIdleTimer.current);
    heroResume();
  };

  useEffect(
    () => () => {
      cancelAnimationFrame(heroRaf.current);
      if (heroIdleTimer.current) clearTimeout(heroIdleTimer.current);
    },
    [],
  );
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
      (district === "all" || l.district.startsWith(district)),
  );

  return (
    <>
      <nav className="bm-nav" ref={navRef}>
        <a className="logo" href="#top">
          <Monogram />
          <span className="logo-text">
            <b>Belmont</b>
            <small>Luxury Real Estate</small>
          </span>
        </a>
        <div className="nav-links">
          <a href="#portfoy">Portföy</a>
          <a href="#hakkinda">Hakkımızda</a>
          <a href="#bolgeler">Bölgeler</a>
          <a href="#sat">Evinizi Satın</a>
          <a className="nav-wa" href={waLink()} target="_blank" rel="noopener">
            WhatsApp
          </a>
        </div>
      </nav>

      {/* ============ HERO ============ */}
      <header className="hero" id="top" ref={heroRef} onMouseMove={onHeroMouseMove} onMouseLeave={onHeroMouseLeave}>
        <div className="hero-scene" aria-hidden="true">
          {/* Fotogerçek villa drone turu — Google Flow (2026-12-07), Belmont imza villası.
              Dosya: public/sites/belmonta/hero-villa.mp4 (720p, 10 sn, h264).
              Temiz adres /hero-villa.mp4 proxy'de içeriye rewrite edilir. */}
          <video
            ref={heroVideoRef}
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
          <p className="eyebrow">Luxury Real Estate · Çeşme</p>
          <h1>
            Çeşme&apos;nin Seçkin
            <br />
            Yaşam Alanları
          </h1>
          <p className="lead">
            Ege&apos;nin en değerli koylarında, özenle seçilmiş satılık ve kiralık mülkler. Belmont, gizlilik ve güvenle
            yürütülen uçtan uca bir gayrimenkul deneyimi sunar.
          </p>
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

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((i) => (
            <span key={i}>
              Çeşme <i>·</i> Alaçatı <i>·</i> Ilıca <i>·</i> Dalyan <i>·</i> İzmir <i>·</i> Çeşme <i>·</i> Alaçatı{" "}
              <i>·</i> Ilıca <i>·</i> Dalyan <i>·</i> İzmir <i>·</i>&nbsp;
            </span>
          ))}
        </div>
      </div>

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
                {listingDistricts().map((d) => (
                  <option key={d} value={d}>
                    {d}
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
                    onClick={() => setFilter(value)}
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

      {/* ============ GİZLİ PORTFÖY ============ */}
      <section className="hidden-sec">
        <div className="wrap">
          <div className="sec-head">
            <div className="left">
              <p className="eyebrow">Off-Market</p>
              <h2>Gizli Portföy</h2>
            </div>
            <p className="lead" style={{ maxWidth: "26rem" }}>
              Bazı mülkler hiçbir zaman ilana çıkmaz. Sahipleri gizlilik ister — biz de saklarız.
            </p>
          </div>
          <div className="hidden-cards">
            {(
              [
                ["Çeşme · Koy İçi", "#2A1C12"],
                ["Alaçatı · Bağ Evi", "#4A2C1A"],
                ["Yarımada · Denize Sıfır", "#36230F"],
              ] as const
            ).map(([label, tone]) => (
              <div className="hcard" key={label}>
                <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                  <rect width={400} height={300} fill={tone} />
                  <rect y={160} width={400} height={140} fill="#14100C" />
                  <rect x={220} y={110} width={130} height={50} fill="#0F0C09" />
                  <g fill="#E8A769">
                    <rect x={234} y={122} width={16} height={26} />
                    <rect x={262} y={122} width={16} height={26} />
                    <rect x={290} y={122} width={16} height={26} />
                  </g>
                </svg>
                <div className="lock">
                  <span className="lock-ring">
                    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4}>
                      <rect x={5} y={11} width={14} height={9} rx={1} />
                      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                    </svg>
                  </span>
                  <p>{label}</p>
                  <small>Yalnızca Davetle</small>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden-cta">
            <p className="lead" style={{ maxWidth: "34rem", textAlign: "center" }}>
              Gizli portföye erişim, kısa bir tanışma görüşmesi sonrası açılır.
            </p>
            <a className="btn btn-terra" href={waLink()} target="_blank" rel="noopener">
              Gizli Portföye Erişim İsteyin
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
                ["Yarımadanın Kalbi", "Çeşme", "Koylar, marina ve merkez — yarımadanın en canlı yaşamı."],
                ["Taş Evler & Rüzgar", "Alaçatı", "Taş dokulu sokaklar ve Ege'nin en aranan villa bölgesi."],
                ["Termal & Plaj", "Ilıca", "Beyaz kumsala yürüme mesafesinde seçkin konutlar."],
                ["Şehir & Yatırım", "İzmir", "Şehir yaşamı ve değer kazanan yatırım fırsatları."],
              ] as const
            ).map(([kicker, title, text]) => (
              <a className="region" href="#portfoy" key={title}>
                <small>{kicker}</small>
                <h3>{title}</h3>
                <p>{text}</p>
              </a>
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
            <a href="#sat">Evinizi Satın</a>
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
