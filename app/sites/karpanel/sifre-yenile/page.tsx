import { ResetPasswordForm } from "./reset-form";

export const metadata = { title: "Yeni şifre belirle", robots: { index: false, follow: true } };

/** [karpanel] E-postadaki bağlantıdan gelinen şifre yenileme sayfası. */
export default async function KarpanelResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <div className="kp-login">
        <div className="kp-card">
          <span className="kp-dot">K</span>
          <div className="kp-brandname">Bağlantı eksik</div>
          <p style={{ margin: 0, color: "#5d6476", fontSize: 14 }}>
            Bu sayfaya e-postadaki sıfırlama bağlantısıyla gelinir.
          </p>
          <a className="kp-btn kp-pri" href="/sifremi-unuttum">Sıfırlama bağlantısı iste</a>
        </div>
      </div>
    );
  }
  return <ResetPasswordForm token={token} />;
}
