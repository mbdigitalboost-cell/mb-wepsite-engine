import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import ListingGallery from "../../ilan/[slug]/gallery-client";
import { gizliGalleryImages } from "@/lib/sites/belmonta/gizli-ilanlar";
import { GIZLI_COOKIE } from "@/lib/sites/belmonta/gizli-portfoy";
import { gizliAccess } from "@/lib/sites/belmonta/gizli-access";
import { getGizliListings } from "@/lib/sites/belmonta/db";
import { BELMONT_WHATSAPP_DISPLAY, waLink } from "@/lib/sites/belmonta/listings";

/* [belmonta] Gizli portföy ilan detayı — kod çerezi yoksa giriş sayfasına döner; aramaya KAPALI.
   FİYAT GÖSTERİLMEZ; CTA yalnız WhatsApp (gizli ilanlar sahibinden'de yoktur). */

export const metadata: Metadata = {
  title: "Gizli Portföy",
  robots: { index: false, follow: false, nocache: true },
};

export default async function GizliIlanPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await gizliAccess((await cookies()).get(GIZLI_COOKIE)?.value);
  if (!access.ok) redirect("/gizli-portfoy");
  const listing = (await getGizliListings(access.dbCode)).find((l) => l.slug === slug);
  if (!listing) notFound();
  const photos = [listing.cover, ...gizliGalleryImages(listing)];

  return (
    <main className="ldetail">
      <div className="ld-top">
        <div className="wrap">
          <Link className="ld-back" href="/gizli-portfoy">
            ← Gizli Portföy
          </Link>
        </div>
      </div>
      <section className="ld-main wrap">
        <div className="ld-left">
          <ListingGallery photos={photos} title={listing.title} />
        </div>
        <div className="ld-right">
          <p className="eyebrow">{listing.district} · Satılık · Gizli Portföy</p>
          <h1>{listing.title}</h1>
          <p className="ld-pno">
            Portföy No <b>{listing.portfolioNo}</b>
          </p>
          <div className="ld-specs">
            {listing.specs.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
          <div className="ld-desc">
            {listing.description.map((p) => (
              <p key={p.slice(0, 32)}>{p}</p>
            ))}
            <p className="ld-note">
              Fiyat ve güncel durum için WhatsApp&apos;tan ulaşın — portföyümüzde fiyatlar yalnızca birebir görüşmede paylaşılır.
            </p>
          </div>
          <div className="ld-ctas">
            <a className="btn btn-terra" href={waLink(listing.title, listing.portfolioNo)} target="_blank" rel="noopener">
              WhatsApp&apos;tan Sor · {BELMONT_WHATSAPP_DISPLAY}
            </a>
          </div>
        </div>
      </section>
      <section className="ld-feats wrap">
        <h2>Özellikler</h2>
        <ul>
          {listing.features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
