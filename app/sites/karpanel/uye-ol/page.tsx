import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { KarpanelSignupForm } from "./signup-form";

/** [karpanel] Üye olma sayfası — oturumu olan doğrudan panele gider. */
export default async function KarpanelSignupPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/panel");

  return (
    <div className="kp-login">
      <KarpanelSignupForm />
    </div>
  );
}
