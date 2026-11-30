import { ForgotPasswordForm } from "./forgot-form";

export const metadata = { title: "Şifremi unuttum" };

/** [karpanel] Şifre sıfırlama isteği sayfası. */
export default function KarpanelForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
