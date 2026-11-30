import Link from "next/link";
import { redirect } from "next/navigation";
import { Users, Globe, ExternalLink } from "lucide-react";
import { loadRoleContext } from "@/lib/auth/require-role";
import { resolveDashboardHome, storeUserHomeHref } from "@/lib/auth/dashboard-home";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SITES, type SiteKind } from "@/lib/sites/registry";
import { StatCard } from "@/components/ui/stat-card";

/**
 * The dashboard's role-based home. Not admin-only and not
 * customer-only — it renders differently depending on who's looking:
 *
 *  - Admin: a stats overview (customer / website / active-website
 *    counts, matching the Phase 4 mockup) with a link into the full
 *    customer list at /dashboard/customers. Counts use
 *    `{count: "exact", head: true}` so this stays cheap even as the
 *    number of rows grows — no row data is fetched just to count it.
 *  - Store user (store_admin / store_editor / store_viewer, via
 *    `isStoreRole`) bound to exactly one customer: redirected straight to
 *    that customer's only store panel
 *    (`/dashboard/customers/[customerId]/stores/[storeId]`), or to the
 *    customer page if the customer has zero or several stores. Faz 36:
 *    this used to compare the raw legacy `"customer"` role, so real
 *    `store_admin` users fell through to "Erişim Bekleniyor".
 *  - Customer with more than one (future-proofing — not possible with
 *    today's data, but the schema allows a user to belong to more than
 *    one customer): a small picker instead of an automatic redirect.
 *  - No membership row at all yet (e.g. just accepted an invite, admin
 *    hasn't linked them to a customer): a plain "waiting for access"
 *    message, not an empty dashboard that looks broken.
 */
export default async function DashboardOverviewPage() {
  const { memberships } = await loadRoleContext();
  const home = resolveDashboardHome(memberships);

  if (home.kind === "admin") {
    const supabase = await createSupabaseServerClient();
    const customerCount = await supabase.from("customers").select("id", { count: "exact", head: true });

    // KURAL (kullanıcı, 2026-11-30): canlı site sayısı ve listesi TEK doğruluk
    // kaynağından, site kaydından (lib/sites/registry.ts) gelir — websites CMS
    // tablosundan DEĞİL (orada yalnız CMS'li kurumsal site vardı; mağaza sitesi
    // ve KârPanel görünmüyordu, sayılar tutmuyordu). Yeni bir site yapmanın
    // zorunlu adımı zaten registry kaydı (SITE_IZOLASYON §6.2); o kayıt girince
    // site bu listede ve sayaçta KENDİLİĞİNDEN görünür, elle ekleme yoktur.
    const liveSites = SITES.filter((site) => site.key !== "panel");
    const KIND_LABEL: Record<SiteKind, string> = {
      store: "Mağaza sitesi",
      corporate: "Kurumsal site",
      saas: "Uygulama (SaaS)",
      panel: "Panel",
    };
    const hostOf = (origin: string) => origin.replace(/^https?:\/\//, "");

    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-foreground/60">
          Admin olarak platform genelindeki özet bilgileri görüyorsunuz.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard label="Müşteri" value={customerCount.count ?? 0} icon={Users} />
          <StatCard label="Canlı web sitesi" value={liveSites.length} icon={Globe} />
        </div>

        <h2 className="mt-8 text-sm font-semibold tracking-tight">Canlı siteler</h2>
        <p className="mt-1 text-xs text-foreground/50">
          Site kaydından okunur; yeni yapılan her site kayda girdiği anda burada görünür.
        </p>
        <ul className="mt-3 divide-y divide-black/5 rounded-lg border border-black/10">
          {liveSites.map((site) => (
            <li key={site.key} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className="font-medium">{site.displayName}</span>
              <span className="text-xs text-foreground/50">{KIND_LABEL[site.kind]}</span>
              <a
                href={site.canonicalOrigin}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-1 text-xs text-brand-accent underline-offset-2 hover:underline"
              >
                {hostOf(site.canonicalOrigin)}
                <ExternalLink aria-hidden="true" className="h-3 w-3" />
              </a>
            </li>
          ))}
        </ul>

        <Link
          href="/dashboard/customers"
          className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-brand-accent underline-offset-2 hover:underline"
        >
          Tüm müşterileri görüntüle →
        </Link>
      </div>
    );
  }

  if (home.kind === "single-customer") {
    // RLS: mağaza kullanıcısı yalnız kendi müşterisinin mağazalarını görür.
    const supabase = await createSupabaseServerClient();
    const { data: stores } = await supabase
      .from("stores")
      .select("id")
      .eq("customer_id", home.customerId);
    redirect(storeUserHomeHref(home.customerId, (stores ?? []).map((store) => store.id)));
  }

  if (home.kind === "pick-customer") {
    const supabase = await createSupabaseServerClient();
    const { data: customers } = await supabase.from("customers").select("id, name").in("id", home.customerIds);
    const nameById = new Map((customers ?? []).map((customer) => [customer.id, customer.name]));

    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Web Siteleriniz</h1>
        <p className="mt-1 text-sm text-foreground/60">
          Birden fazla müşteriye bağlısınız, birini seçin.
        </p>
        <ul className="mt-6 divide-y divide-black/10 rounded-lg border border-black/10">
          {home.customerIds.map((customerId) => (
            <li key={customerId}>
              <Link
                href={`/dashboard/customers/${customerId}`}
                className="block px-4 py-3 text-sm hover:bg-black/5"
              >
                {nameById.get(customerId) ?? customerId}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Erişim Bekleniyor</h1>
      <p className="mt-2 text-sm text-foreground/60">
        Hesabınız henüz bir müşteriye bağlanmadı. Yöneticinizin sizi bir
        müşteriye eklemesini bekleyin.
      </p>
    </div>
  );
}
