import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { KarpanelLoginForm } from "./login-form";

/**
 * [karpanel] Giriş ekranı — Faz 2c: gerçek Supabase Auth. Oturumu olan
 * doğrudan panele gider; form login-form.tsx'te (server action ile).
 * Tasarım: docs/karpanel/prototip-v15.html giriş kartı.
 */
export default async function KarpanelLogin() {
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
