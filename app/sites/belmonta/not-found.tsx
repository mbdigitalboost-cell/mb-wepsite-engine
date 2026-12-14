import Link from "next/link";

/** [belmonta] Markalı 404 — segmentin catch-all'ı notFound() atınca render edilir. */
export default function BelmontaNotFound() {
  return (
    <div className="nf">
      <div className="inner">
        <svg width={88} height={88} viewBox="0 0 240 240" aria-hidden="true">
          <circle cx={120} cy={120} r={112} fill="none" stroke="#CBB696" strokeWidth={5} />
          <path d="M 72 142 A 48 48 0 0 1 168 142" stroke="#CBB696" strokeWidth={5} fill="none" />
          <line x1={46} y1={142} x2={194} y2={142} stroke="#CBB696" strokeWidth={5} />
          <text x={120} y={136} textAnchor="middle" fontFamily="var(--bm-didone)" fontWeight={600} fontSize={86} fill="#F4EDE2">
            B
          </text>
        </svg>
        <h1>Aradığınız sayfa bulunamadı</h1>
        <p>Aradığınız mülk satılmış ya da sayfa taşınmış olabilir. Portföyümüz sizi bekliyor.</p>
        <Link href="/" className="btn btn-terra">
          Ana Sayfaya Dön
        </Link>
      </div>
    </div>
  );
}
