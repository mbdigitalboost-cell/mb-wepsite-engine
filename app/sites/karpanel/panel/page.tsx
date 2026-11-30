import { redirect } from "next/navigation";
import { loadKarpanelSession, type KarpanelLock } from "@/lib/sites/karpanel/auth";
import { karpanelSignOutAction } from "../actions";
import { KarpanelChangePasswordForm } from "./change-password-form";

/**
 * [karpanel] Dashboard — Faz 2c: oturum kapısı gerçek. Sıra:
 * oturum yok → girişe; geçici şifre → şifre belirleme; tenant eşlemesi yok ya
 * da kilit (dondurulmuş/kapalı/demosu bitmiş) → kilit ekranı; yoksa kabuk.
 * Veri ekranları (kâr, siparişler) Faz 3'te bu kabuğa bağlanır.
 */

const NAV: ReadonlyArray<[label: string, items: readonly string[]]> = [
  ["Takip", ["Genel bakış", "Siparişler", "Alıcılar", "Red Kalkanı", "Param Nerede?", "Kargo ve iade", "İstatistik"]],
  ["Maliyet", ["Ürünler", "Stok", "Reklam harcaması"]],
  ["Araçlar", ["Kampanyalar", "Pazar Radarı", "Rapor", "Kâr hesaplayıcı", "Dosya yükle", "Bağlantılar", "Ayarlar"]],
];

const LOCK_TEXT: Record<KarpanelLock, { title: string; body: string }> = {
  pending: {
    title: "Başvurun alındı 🎉",
    body: "Hesabın hazır, mağazan onay sırasında. En kısa sürede onaylayıp WhatsApp'tan haber vereceğiz — sonra panelin açılacak.",
  },
  demo_expired: {
    title: "Demo süren doldu",
    body: "Panelin ve verilerin duruyor. Aboneliğini başlatmak için bize yazman yeterli — açar açmaz kaldığın yerden devam edersin.",
  },
  frozen: {
    title: "Hesabın donduruldu",
    body: "Verilerin güvende. Yeniden açmak için bizimle iletişime geç.",
  },
  closed: {
    title: "Hesap kapalı",
    body: "Bu mağazanın KârPanel hesabı kapatıldı. Bir yanlışlık olduğunu düşünüyorsan bize ulaş.",
  },
};

function CenteredCard({ title, body, showContact }: { title: string; body: string; showContact?: boolean }) {
  return (
    <div className="kp-login">
      <div className="kp-card">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="kp-dot">K</span>
          <div className="kp-brandname">{title}</div>
        </div>
        <p style={{ margin: 0 }}>{body}</p>
        {showContact ? (
          <a className="kp-mbb" href="https://www.instagram.com/mbdigitalboost/" target="_blank" rel="noopener" style={{ justifySelf: "center" }}>
            <b>MB Digital Boost</b> · @mbdigitalboost
          </a>
        ) : null}
        <form action={karpanelSignOutAction}>
          <button className="kp-btn" type="submit" style={{ width: "100%" }}>Çıkış yap</button>
        </form>
      </div>
    </div>
  );
}

export default async function KarpanelDashboard() {
  const session = await loadKarpanelSession();
  if (!session) redirect("/");

  if (session.mustChangePassword) {
    return (
      <div className="kp-login">
        <KarpanelChangePasswordForm />
      </div>
    );
  }

  if (!session.tenant) {
    return (
      <CenteredCard
        title="Hesap bağlı değil"
        body="Bu hesap bir KârPanel mağazasına bağlanmamış. Bir yanlışlık olduğunu düşünüyorsan bize ulaş."
        showContact
      />
    );
  }

  if (session.lock) {
    const text = LOCK_TEXT[session.lock];
    return <CenteredCard title={text.title} body={text.body} showContact />;
  }

  const tenant = session.tenant;

  return (
    <div className="kp-app">
      <aside className="kp-side">
        <div>
          <span className="kp-lg">
            <span className="kp-dot">K</span>KârPanel
          </span>
          <small>MB Digital Boost ürünü</small>
        </div>
        <div className="kp-store">
          <span className="kp-sub" style={{ color: "#8e9095" }}>Mağaza</span>
          <b style={{ display: "block", fontSize: 15 }}>{tenant.name}</b>
        </div>
        <nav className="kp-nav" aria-label="Menü">
          {NAV.map(([label, items]) => (
            <div key={label} style={{ display: "contents" }}>
              <div className="kp-navlab">{label}</div>
              {items.map((item, index) => (
                <span key={item} className={label === "Takip" && index === 0 ? "kp-on" : undefined}>
                  {item}
                  {label === "Takip" && index === 0 ? null : <i className="kp-soon">yakında</i>}
                </span>
              ))}
            </div>
          ))}
        </nav>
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
      <main className="kp-main">
        <h1>Genel bakış</h1>
        <p className="kp-lead">
          Hoş geldin! {tenant.status === "demo" ? "Demo hesabın açık." : "Aboneliğin aktif."} Mağazanın net kârını
          sipariş sipariş burada izleyeceksin.
        </p>
        <div className="kp-empty">
          <b>Panelin kuruluyor</b>
          <span>
            Sipariş, maliyet ve kâr ekranları sırayla bağlanıyor. Hazır olduklarında bu ekran mağazanın rakamlarıyla
            dolacak.
          </span>
        </div>
      </main>
    </div>
  );
}
