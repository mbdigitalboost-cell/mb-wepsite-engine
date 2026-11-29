/**
 * [karpanel] Faz 1 — giriş ekranı (ön izleme). Gerçek kimlik doğrulama Faz 2'de
 * Supabase Auth ile gelir; şimdilik "Giriş yap" boş dashboard'a götürür ve
 * sayfada ön izleme notu durur (kullanıcı kararı, 2026-11-29: "açık kalsın").
 * Tasarım: docs/karpanel/prototip-v15.html giriş kartı.
 */
export default function KarpanelLogin() {
  return (
    <div className="kp-login">
      <div className="kp-card">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="kp-dot">K</span>
          <div>
            <div className="kp-brandname">KârPanel</div>
            <div className="kp-sub">e-ticaretin kâr paneli</div>
          </div>
        </div>
        <p style={{ margin: 0 }}>Mağaza panelinize giriş yapın.</p>
        <label className="kp-f">
          E-posta
          <input type="email" name="email" autoComplete="username" placeholder="magaza@ornek.com" />
        </label>
        <label className="kp-f">
          Şifre
          <input type="password" name="password" autoComplete="current-password" placeholder="••••••••" />
        </label>
        <a className="kp-btn kp-pri" href="/panel">
          Giriş yap
        </a>
        <p className="kp-note" style={{ margin: 0 }}>
          Ön izleme: üyelik sistemi henüz bağlanmadı. Giriş bilgilerin hazır olduğunda sana WhatsApp'tan ya da
          e-postayla gönderilecek; her müşteri yalnız kendi mağazasını görür.
        </p>
        <a
          className="kp-mbb"
          href="https://www.instagram.com/mbdigitalboost/"
          target="_blank"
          rel="noopener"
          style={{ justifySelf: "center" }}
        >
          Bir <b>MB Digital Boost</b> ürünüdür · @mbdigitalboost
        </a>
      </div>
    </div>
  );
}
