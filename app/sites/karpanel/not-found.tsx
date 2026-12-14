import type { Metadata } from "next";
import Link from "next/link";

/** [karpanel] Faz 1 — markalı 404 (store not-found modeli). */
export const metadata: Metadata = {
  title: { absolute: "Sayfa bulunamadı | Kârdayım" },
  robots: { index: false, follow: true },
};

export default function KarpanelNotFound() {
  return (
    <div className="kp-404">
      <div className="kp-card">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="kp-dot">K</span>
          <div className="kp-brandname">Kârdayım</div>
        </div>
        <p style={{ margin: 0 }}>Aradığın sayfa yok ya da taşınmış.</p>
        <Link href="/" className="kp-btn kp-pri">
          Giriş ekranına dön
        </Link>
      </div>
    </div>
  );
}
