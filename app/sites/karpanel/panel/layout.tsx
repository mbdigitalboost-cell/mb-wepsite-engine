import { redirect } from "next/navigation";
import { loadKarpanelSession, type KarpanelLock } from "@/lib/sites/karpanel/auth";
import { karpanelSignOutAction } from "../actions";
import { KarpanelChangePasswordForm } from "./change-password-form";
import { PanelNav } from "./panel-nav";

/**
 * [karpanel] /panel kabuğu — Faz 3: oturum/kilit kapıları TEK yerde (layout),
 * alt sayfalar yalnız içerik çizer. Sıra: oturum yok → girişe; geçici şifre →
 * şifre belirleme; eşleme yok ya da kilit (onay bekliyor / dondurulmuş /
 * kapalı / demosu bitmiş) → kilit ekranı; açıkken kenar menü + içerik.
 */

/** Uygulamanın kendisi aramaya kapalı (robots.txt'te de disallow). */
export const metadata = { robots: { index: false, follow: false } };

const LOCK_TEXT: Record<KarpanelLock, { title: string; body: string }> = {
  pending: {
    title: "Başvurun alındı 🎉",
    body: "Hesabın hazır, mağazan onay sırasında. En kısa sürede onaylayıp WhatsApp'tan haber vereceğiz — sonra panelin açılacak.",
  },
  demo_expired: {
    title: "Demo süren doldu",
    body: "Panelin ve verilerin duruyor. Aboneliğini başlatmak için bize yazman yeterli — açar açmaz kaldığın yerden devam edersin.",
  },
  frozen: { title: "Hesabın donduruldu", body: "Verilerin güvende. Yeniden açmak için bizimle iletişime geç." },
  closed: { title: "Hesap kapalı", body: "Bu mağazanın hesabı kapatıldı. Bir yanlışlık olduğunu düşünüyorsan bize ulaş." },
};

function CenteredCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="kp-login">
      <div className="kp-card">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="kp-dot">K</span>
          <div className="kp-brandname">{title}</div>
        </div>
        <p style={{ margin: 0 }}>{body}</p>
        <a className="kp-mbb" href="https://www.instagram.com/mbdigitalboost/" target="_blank" rel="noopener" style={{ justifySelf: "center" }}>
          <b>MB Digital Boost</b> · @mbdigitalboost
        </a>
        <form action={karpanelSignOutAction}>
          <button className="kp-btn" type="submit" style={{ width: "100%" }}>Çıkış yap</button>
        </form>
      </div>
    </div>
  );
}

export default async function KarpanelPanelLayout({ children }: { children: React.ReactNode }) {
  const session = await loadKarpanelSession();
  if (!session) redirect("/giris");

  if (session.mustChangePassword) {
    return (
      <div className="kp-login">
        <KarpanelChangePasswordForm />
      </div>
    );
  }
  if (!session.tenant) {
    return <CenteredCard title="Hesap bağlı değil" body="Bu hesap bir mağazaya bağlanmamış. Bir yanlışlık olduğunu düşünüyorsan bize ulaş." />;
  }
  if (session.lock) {
    const text = LOCK_TEXT[session.lock];
    return <CenteredCard title={text.title} body={text.body} />;
  }

  return (
    <div className="kp-app">
      <aside className="kp-side">
        <div>
          <span className="kp-lg">
            <span className="kp-dot">K</span>Kârdayım
          </span>
          <small>MB Digital Boost ürünü</small>
        </div>
        <div className="kp-store">
          <span className="kp-sub" style={{ color: "#8e9095" }}>Mağaza</span>
          <b style={{ display: "block", fontSize: 15 }}>{session.tenant.name}</b>
        </div>
        <PanelNav />
        <div className="kp-sidefoot">
          <a className="kp-mbb" href="https://www.instagram.com/mbdigitalboost/" target="_blank" rel="noopener">
            Bir <b>MB Digital Boost</b> ürünü
          </a>
          <form action={karpanelSignOutAction}>
            <button type="submit" style={{ background: "none", border: 0, padding: 0, color: "#a6a8ae", cursor: "pointer", font: "inherit" }}>
              Çıkış
            </button>
          </form>
        </div>
      </aside>
      <main className="kp-main">{children}</main>
    </div>
  );
}
