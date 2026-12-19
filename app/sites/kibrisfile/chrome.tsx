import Link from "next/link";
import { BRAND, REGIONS, contactHref } from "@/lib/sites/kibrisfile/brand";
import { SERVICES } from "@/lib/sites/kibrisfile/services";
import { Logo } from "./logo";

/** [kibrisfile] Üst menü, altbilgi ve sabit mesaj düğmesi. */
export function Header() {
  return (
    <header className="kf-header">
      <div className="kf-wrap kf-header-in">
        <Link href="/" aria-label="Kıbrıs File ana sayfa">
          <Logo onDark />
        </Link>
        <nav aria-label="Ana menü" className="kf-nav">
          <Link href="/#hizmetler">Hizmetler</Link>
          <Link href="/#hesapla">Fiyat hesapla</Link>
          <Link href="/#isler">Yaptığımız işler</Link>
          <Link href="/#teklif" className="kf-nav-cta">
            Teklif iste
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="kf-footer">
      <div className="kf-wrap kf-footer-in">
        <div>
          <Logo onDark />
          <p className="kf-footer-lead">
            Kuzey Kıbrıs Türk Cumhuriyeti genelinde güvenlik filesi ölçüsü ve montajı. {REGIONS.join(", ")}.
          </p>
        </div>
        <div>
          <h2>Hizmetler</h2>
          <ul>
            {SERVICES.map((s) => (
              <li key={s.slug}>
                <Link href={`/hizmet/${s.slug}`}>{s.name}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>İletişim</h2>
          <ul>
            {BRAND.phoneDisplay ? (
              <li>
                <a href={`tel:${BRAND.phoneDisplay.replace(/\s/g, "")}`}>{BRAND.phoneDisplay}</a>
              </li>
            ) : null}
            {BRAND.whatsapp ? (
              <li>
                <a href={`https://wa.me/${BRAND.whatsapp}`} target="_blank" rel="noopener noreferrer">
                  WhatsApp
                </a>
              </li>
            ) : null}
            {BRAND.email ? (
              <li>
                <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
              </li>
            ) : null}
            <li>
              <a href={BRAND.instagramUrl} target="_blank" rel="noopener noreferrer">
                Instagram: @{BRAND.instagramHandle}
              </a>
            </li>
            {BRAND.address ? <li>{BRAND.address}</li> : null}
          </ul>
        </div>
      </div>
      <div className="kf-wrap kf-footer-base">
        <span>
          © {new Date().getFullYear()} {BRAND.name}, {BRAND.legalName}
        </span>
        <span>Site: MB Digital Boost</span>
      </div>
    </footer>
  );
}

export function FloatingContact() {
  const { href, channel } = contactHref("Merhaba, sitenizden yazıyorum. Güvenlik filesi için bilgi almak istiyorum.");
  return (
    <a className="kf-float" href={href} target="_blank" rel="noopener noreferrer">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.300-2.900c-.3-.4.300-.4.700-1.300.1-.2 0-.3 0-.5s-.6-1.400-.8-1.900-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.200 5.200 5.200 0 0 0 1.100 2.700 11.800 11.800 0 0 0 4.500 4c1.700.7 2.300.8 3.200.7a2.700 2.700 0 0 0 1.800-1.300 2.200 2.200 0 0 0 .100-1.300c0-.100-.200-.200-.500-.300Z" />
      </svg>
      <span>{channel === "whatsapp" ? "WhatsApp'tan yazın" : "Instagram'dan yazın"}</span>
    </a>
  );
}
