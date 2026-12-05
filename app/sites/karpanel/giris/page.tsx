import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { KarpanelLoginForm } from "../login-form";

/**
 * [karpanel] Giriş ekranı. Oturumu olan doğrudan panele gider.
 *
 * 2026-12-05'e kadar bu ekran sitenin KÖKÜNDEYDİ; kök artık tanıtım
 * sayfası (kullanıcı isteği: "giriş ekranında tanıtım için sayfa olsun").
 */
export default async function KarpanelLoginPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/panel");

  return (
    <div className="kp-login">
      <KarpanelLoginForm />
    </div>
  );
}
