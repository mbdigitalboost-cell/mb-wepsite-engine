import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadPublicKarpanelPricing } from "@/lib/sites/karpanel/pricing-server";
import { formatTry, singleAnalysisPrice } from "@/lib/sites/karpanel/pricing";
import { KarpanelSignupForm } from "./signup-form";

/**
 * [karpanel] Üye olma sayfası — oturumu olan doğrudan panele gider.
 * Fiyatlar settings'ten sunucuda okunur (ziyaretçi anon olduğu için
 * service role ile; bkz. pricing-server.ts) ve forma prop olarak verilir.
 */
/** Üyelik sayfası herkese açık ve aramaya AÇIK (sitemap'te listelenir). */
export const metadata = {
  title: "Üye ol",
  description:
    "Kârdayım'a üye ol, mağazanı bağla ve sipariş başına gerçek net kârını ücretsiz denemeyle gör.",
  alternates: { canonical: "/uye-ol" },
};

export default async function KarpanelSignupPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect("/panel");

  const pricing = await loadPublicKarpanelPricing();
  const analysis = singleAnalysisPrice(pricing);

  return (
    <div className="kp-login">
      <KarpanelSignupForm
        monthlyLabel={pricing.monthlyTry === null ? null : formatTry(pricing.monthlyTry)}
        launchLabel={pricing.launchTry === null ? null : formatTry(pricing.launchTry)}
        launchMonths={pricing.launchMonths}
        demoDays={pricing.demoDays}
        monthlyLite={pricing.monthlyLite}
        analysisLabel={analysis === null ? null : formatTry(analysis)}
        creditValidityMonths={pricing.creditValidityMonths}
      />
    </div>
  );
}
