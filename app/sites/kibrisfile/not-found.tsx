import Link from "next/link";
import { LogoMark } from "./logo";

/** [kibrisfile] Markalı 404 — segmentin catch-all'ı notFound() atınca render edilir. */
export default function KibrisFileNotFound() {
  return (
    <main className="kf-nf">
      <LogoMark size={72} />
      <h1>Bu sayfa bulunamadı</h1>
      <p>Adres değişmiş ya da yanlış yazılmış olabilir. Hizmetlere ve fiyat hesaplayıcıya ana sayfadan ulaşabilirsiniz.</p>
      <Link href="/" className="kf-btn kf-btn--hi">
        Ana sayfaya dön
      </Link>
    </main>
  );
}
