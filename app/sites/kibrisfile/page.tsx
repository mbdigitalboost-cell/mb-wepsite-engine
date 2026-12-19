import Link from "next/link";
import { BRAND, REGIONS, contactHref } from "@/lib/sites/kibrisfile/brand";
import { FAQ } from "@/lib/sites/kibrisfile/faq";
import { getPriceTable } from "@/lib/sites/kibrisfile/prices-db";
import { GALLERY, REFERENCES, SECTORS } from "@/lib/sites/kibrisfile/references";
import { businessJsonLd, faqJsonLd, jsonLdString } from "@/lib/sites/kibrisfile/seo";
import { GROUPS, SERVICES, type ServiceGroup } from "@/lib/sites/kibrisfile/services";
import { Calculator } from "./calculator";
import { FloatingContact, Footer, Header } from "./chrome";
import { NetHero } from "./net-hero";
import { QuoteForm } from "./quote-form";

/** [kibrisfile] Ana sayfa. Fiyatlar panelden gelir; 60 sn'de bir yenilenir. */
export const revalidate = 60;

const STEPS = [
  { title: "Ölçüyü girin", text: "Hesaplayıcıya en ve boyu yazın, ortalama fiyatı dolar olarak görün." },
  { title: "Keşfe gelelim", text: "Yerinde ölçü alır, montaj koşullarına bakar ve kesin fiyatı veririz." },
  { title: "Fileyi gerelim", text: "File ölçüye göre hazırlanır, kenar halatıyla gerilip sabitlenir." },
];

export default async function KibrisFileHome() {
  const prices = await getPriceTable();
  const contact = contactHref("Merhaba, sitenizden yazıyorum. Güvenlik filesi için bilgi almak istiyorum.");
  const calcServices = SERVICES.map((s) => ({ slug: s.slug, name: s.name, group: s.group }));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString([businessJsonLd(), faqJsonLd()]) }} />
      <Header />
      <main>
        <section className="kf-hero">
          <NetHero />
          <div className="kf-wrap kf-hero-in">
            <h1>
              Düşmeden önce
              <br />
              file tutar.
            </h1>
            <p className="kf-hero-lead">
              Kuzey Kıbrıs’ta inşaatlarda, hastanelerde ve devlet dairelerinde boşlukları; evlerde balkon ve pencereleri güvenlik filesiyle
              kapatıyoruz. Çocuk, kedi ve güvercin için de aynı file.
            </p>
            <div className="kf-hero-cta">
              <Link href="/#hesapla" className="kf-btn kf-btn--hi">
                m² fiyatını hesapla
              </Link>
              <a href={contact.href} target="_blank" rel="noopener noreferrer" className="kf-btn kf-btn--ghost">
                {contact.channel === "whatsapp" ? "WhatsApp'tan yazın" : "Instagram'dan yazın"}
              </a>
            </div>
            <p className="kf-hero-regions">{REGIONS.join(" / ")}</p>
          </div>
        </section>

        <section id="hesapla" className="kf-sec kf-sec--calc">
          <div className="kf-wrap">
            <h2>Fileniz kaç dolar tutar?</h2>
            <p className="kf-sec-lead">Hizmeti seçin, ölçüyü yazın. Ortalama fiyat anında çıkar; kesin fiyatı keşiften sonra veririz.</p>
            <Calculator services={calcServices} prices={prices} />
          </div>
        </section>

        <section id="hizmetler" className="kf-sec">
          <div className="kf-wrap">
            <h2>Nerelere file geriyoruz?</h2>
            {(Object.keys(GROUPS) as ServiceGroup[]).map((g) => (
              <div key={g} className="kf-group">
                <div className="kf-group-head">
                  <h3>{GROUPS[g].title}</h3>
                  <p>{GROUPS[g].lead}</p>
                </div>
                <ul className="kf-svc-list">
                  {SERVICES.filter((s) => s.group === g).map((s) => (
                    <li key={s.slug}>
                      <Link href={`/hizmet/${s.slug}`} className="kf-svc">
                        <span className="kf-svc-name">{s.name}</span>
                        <span className="kf-svc-sum">{s.summary}</span>
                        <span className="kf-svc-places">{s.places.slice(0, 3).join(", ")}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="kf-sec kf-sec--ink">
          <div className="kf-wrap">
            <h2>Üç adımda bitiyor</h2>
            <ol className="kf-steps">
              {STEPS.map((s) => (
                <li key={s.title}>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="isler" className="kf-sec">
          <div className="kf-wrap">
            <h2>Yaptığımız işler ve referanslar</h2>
            <p className="kf-sec-lead">Müteahhitlerden kamu binalarına, tek bir balkondan bütün bir şantiyeye.</p>
            <div className="kf-refs">
              <ul className="kf-ref-names">
                {REFERENCES.map((r) => (
                  <li key={r.name}>
                    <strong>{r.name}</strong>
                    <span>{r.work}</span>
                  </li>
                ))}
              </ul>
              <ul className="kf-sectors">
                {SECTORS.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            {GALLERY.length > 0 ? (
              <ul className="kf-gallery">
                {GALLERY.map((g) => (
                  <li key={g.src}>
                    <figure>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={g.src} alt={g.alt} width={g.width} height={g.height} loading="lazy" decoding="async" />
                      {g.place ? <figcaption>{g.place}</figcaption> : null}
                    </figure>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="kf-gallery-empty">
                İş fotoğraflarımız yakında burada. Şimdilik son uygulamalarımızı{" "}
                <a href={BRAND.instagramUrl} target="_blank" rel="noopener noreferrer">
                  Instagram’da @{BRAND.instagramHandle}
                </a>{" "}
                hesabında görebilirsiniz.
              </p>
            )}
          </div>
        </section>

        <section className="kf-sec kf-sec--faq">
          <div className="kf-wrap kf-faq-wrap">
            <h2>Sık sorulanlar</h2>
            <div className="kf-faq">
              {FAQ.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="teklif" className="kf-sec kf-sec--quote">
          <div className="kf-wrap kf-quote-wrap">
            <div>
              <h2>Teklif isteyin</h2>
              <p className="kf-sec-lead">Bilgilerinizi bırakın, sizi arayıp keşif günü belirleyelim. Keşif için KKTC’nin her yerine geliyoruz.</p>
            </div>
            <QuoteForm services={SERVICES.map((s) => s.name)} regions={[...REGIONS]} whatsapp={BRAND.whatsapp} instagramHandle={BRAND.instagramHandle} />
          </div>
        </section>
      </main>
      <Footer />
      <FloatingContact />
    </>
  );
}
