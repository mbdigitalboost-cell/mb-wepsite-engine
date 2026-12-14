"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * [karpanel] Tanıtım sayfasının üst barı — kullanıcı isteği (2026-12-05):
 * "sağ üstten kayıt ol giriş yap olsun".
 *
 * Oturumu olan ziyaretçiye giriş/üyelik yerine "Panele git" gösterilir
 * (sunucudan `signedIn` ile gelir). Sayfa kaydırılınca bar koyulaşıp
 * yapışır; mobilde bağlantılar tek satırda kalsın diye metinler kısalır.
 */
export function LandingNav({ signedIn }: { signedIn: boolean }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`kp-lnav ${scrolled ? "on" : ""}`}>
      <Link href="/" className="kp-lnav-brand">
        <span className="kp-dot">K</span>
        <span>
          <b>Kârdayım</b>
          <small>e-ticaretin kâr paneli</small>
        </span>
      </Link>

      <nav className="kp-lnav-links">
        <a className="kp-lnav-anchor" href="#nasil">Nasıl çalışır</a>
        <a className="kp-lnav-anchor" href="#radar">Pazar Radarı</a>
        <a className="kp-lnav-anchor" href="#fiyat">Fiyat</a>
        {signedIn ? (
          <a className="kp-lbtn kp-lbtn-pri" href="/panel">Panele git</a>
        ) : (
          <>
            <a className="kp-lbtn" href="/giris">Giriş yap</a>
            <a className="kp-lbtn kp-lbtn-pri" href="/uye-ol">Üye ol</a>
          </>
        )}
      </nav>
    </header>
  );
}
