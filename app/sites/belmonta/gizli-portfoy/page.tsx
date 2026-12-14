import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";

import { PageFooter, PageNav, WaIcon } from "../chrome";
import { MiniCard } from "../page-parts";
import { lockAction } from "./actions";
import KodForm from "./kod-form";
import { BELMONT_WHATSAPP } from "@/lib/sites/belmonta/listings";
import { GIZLI_COOKIE } from "@/lib/sites/belmonta/gizli-portfoy";
import { gizliAccess } from "@/lib/sites/belmonta/gizli-access";
import { getGizliListings } from "@/lib/sites/belmonta/db";

/* [belmonta] Gizli Portföy — kodlu giriş. Sayfa aramaya KAPALI; ilan verisi yalnız kod doğruysa
   sunucuda işlenip gönderilir. */

export const metadata: Metadata = {
  title: "Gizli Portföy",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: "/gizli-portfoy" },
};

export default async function GizliPortfoyPage() {
  const access = await gizliAccess((await cookies()).get(GIZLI_COOKIE)?.value);
  const open = access.ok;
  const GIZLI_LISTINGS = open ? await getGizliListings(access.dbCode) : [];
  const wa = `https://wa.me/${BELMONT_WHATSAPP}?text=${encodeURIComponent("Merhaba, gizli portföy için erişim kodu almak istiyorum.")}`;

  return (
    <main className="pg" lang="tr">
      <PageNav lang="tr" switchHref="/en" />
      <header className="pg-hero">
        <div className="wrap">
          <nav className="pg-crumbs" aria-label="breadcrumb">
            <Link href="/">Ana Sayfa</Link>
            <span>/</span>
            <b>Gizli Portföy</b>
          </nav>
          <p className="eyebrow">Off-Market</p>
          <h1>Gizli Portföy</h1>
          <p className="pg-lead">
            {open
              ? "Hiçbir platformda ilana çıkmayan, yalnızca davetle paylaşılan seçkin mülklerimiz."
              : "Bu bölüm yalnızca davetle açılır. Erişim kodunu Belmont'tan alabilirsiniz."}
          </p>
        </div>
      </header>

      <section className="pg-sec">
        <div className="wrap">
          {open ? (
            <>
              {GIZLI_LISTINGS.length ? (
                <div className="pg-grid">
                  {GIZLI_LISTINGS.map((l) => (
                    <MiniCard key={l.slug} listing={l} lang="tr" />
                  ))}
                </div>
              ) : (
                <div className="pg-empty">
                  <h3>Şu an paylaşılabilir mülk yok</h3>
                  <p>Yeni mülkler eklendiğinde bu sayfada görünür. Aradığınız özellikleri iletirseniz size öncelikle haber veririz.</p>
                  <a className="btn btn-terra" href={wa} target="_blank" rel="noopener">
                    <WaIcon /> WhatsApp&apos;tan Yazın
                  </a>
                </div>
              )}
              <form action={lockAction} className="gp-lock">
                <button type="submit" className="all-link">
                  Oturumu kapat
                </button>
              </form>
            </>
          ) : (
            <div className="gp-box">
              <KodForm />
              <p className="gp-help">
                Kodunuz yok mu?{" "}
                <a href={wa} target="_blank" rel="noopener">
                  WhatsApp&apos;tan isteyin
                </a>
              </p>
            </div>
          )}
        </div>
      </section>

      <PageFooter lang="tr" />
    </main>
  );
}
