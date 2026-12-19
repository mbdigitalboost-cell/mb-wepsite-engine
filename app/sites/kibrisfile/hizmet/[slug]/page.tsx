import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND, REGIONS } from "@/lib/sites/kibrisfile/brand";
import { getPriceTable } from "@/lib/sites/kibrisfile/prices-db";
import { breadcrumbJsonLd, jsonLdString, serviceJsonLd } from "@/lib/sites/kibrisfile/seo";
import { SERVICES, findService } from "@/lib/sites/kibrisfile/services";
import { Calculator } from "../../calculator";
import { FloatingContact, Footer, Header } from "../../chrome";
import { QuoteForm } from "../../quote-form";

/** [kibrisfile] Hizmet sayfası — her hizmet kendi adresinde, kendi hesaplayıcısıyla. */
export const revalidate = 60;
export const dynamicParams = false;

export function generateStaticParams() {
  return SERVICES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = findService(slug);
  if (!s) return {};
  const title = `${s.title} | KKTC`;
  return {
    title,
    description: s.metaDescription,
    alternates: { canonical: `/hizmet/${s.slug}` },
    openGraph: { title: `${title} | ${BRAND.name}`, description: s.metaDescription, url: `/hizmet/${s.slug}` },
  };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = findService(slug);
  if (!s) notFound();
  const prices = await getPriceTable();
  const others = SERVICES.filter((o) => o.slug !== s.slug);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([serviceJsonLd(s), breadcrumbJsonLd(s)]) }} />
      <Header />
      <main>
        <section className="kf-page-head">
          <div className="kf-wrap">
            <nav aria-label="Konum" className="kf-crumb">
              <Link href="/">Ana sayfa</Link>
              <span aria-hidden="true">/</span>
              <span>{s.name}</span>
            </nav>
            <h1>{s.title}</h1>
            <p className="kf-hero-lead">{s.summary}</p>
          </div>
        </section>

        <section className="kf-sec">
          <div className="kf-wrap kf-article">
            <div className="kf-prose">
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p>
                {REGIONS.join(", ")} ve KKTC’nin diğer bölgelerinde ölçü ve montaj yapıyoruz.
              </p>
            </div>
            <aside className="kf-places">
              <h2>Nerelerde uygulanır?</h2>
              <ul>
                {s.places.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        <section id="hesapla" className="kf-sec kf-sec--calc">
          <div className="kf-wrap">
            <h2>{s.name} fiyatını hesaplayın</h2>
            <p className="kf-sec-lead">Ölçüyü yazın, dolar üzerinden ortalama fiyat anında çıksın.</p>
            <Calculator services={SERVICES.map((x) => ({ slug: x.slug, name: x.name, group: x.group }))} prices={prices} initialSlug={s.slug} />
          </div>
        </section>

        <section id="teklif" className="kf-sec kf-sec--quote">
          <div className="kf-wrap kf-quote-wrap">
            <div>
              <h2>Teklif isteyin</h2>
              <p className="kf-sec-lead">Bilgilerinizi bırakın, sizi arayıp keşif günü belirleyelim.</p>
            </div>
            <QuoteForm
              services={SERVICES.map((x) => x.name)}
              regions={[...REGIONS]}
              whatsapp={BRAND.whatsapp}
              instagramHandle={BRAND.instagramHandle}
              initialService={s.name}
            />
          </div>
        </section>

        <section className="kf-sec">
          <div className="kf-wrap">
            <h2>Diğer hizmetler</h2>
            <ul className="kf-other">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link href={`/hizmet/${o.slug}`}>{o.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
      <FloatingContact />
    </>
  );
}
