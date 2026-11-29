import type { Metadata } from "next";

/** [karpanel] Faz 1 — markalı 404 (store not-found modeli). */
export const metadata: Metadata = {
  title: { absolute: "Sayfa bulunamadı | KârPanel" },
  robots: { index: false, follow: true },
};

export default function KarpanelNotFound() {
  return (
    <div className="kp-404">
      <div className="kp-card">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="kp-dot">K</span>
          <div className="kp-brandname">KârPanel</div>
        </div>
        <p style={{ margin: 0 }}>Aradığın sayfa yok ya da taşınmış.</p>
        <a className="kp-btn kp-pri" href="/">
          Giriş ekranına dön
        </a>
      </div>
    </div>
  );
}
