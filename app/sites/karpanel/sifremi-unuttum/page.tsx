import { ForgotPasswordForm } from "./forgot-form";

export const metadata = { title: "Şifremi unuttum", robots: { index: false, follow: true } };

/** [karpanel] Şifre sıfırlama isteği sayfası. */
export default function KarpanelForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
