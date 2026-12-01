import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import {
  createKarpanelAdminClient,
  describeKarpanelDbError,
  TENANT_STATUS_LABELS,
  type KarpanelTenant,
} from "./karpanel-db";

/**
 * [panel] Kârdayım modülü ana sayfası — Faz 2b: özet kartları + müşteri
 * (tenant) listesi. Veri karpanel şemasından service role ile okunur
 * (karpanel-db.ts'in izolasyon notları).
 */

const dateFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric" });
const fmtDate = (value: string | null) => (value ? dateFmt.format(new Date(value)) : "—");

const STATUS_PILL: Record<string, string> = {
  pending: "bg-rose-100 text-rose-900",
  demo: "bg-amber-100 text-amber-900",
  active: "bg-emerald-100 text-emerald-900",
  frozen: "bg-sky-100 text-sky-900",
  closed: "bg-neutral-200 text-neutral-600",
};

export default async function KarpanelHomePage() {
  await requireAdmin();
  const kp = createKarpanelAdminClient();

  const [tenantsResult, pendingResult, ledgerResult, analysesResult, supportResult] = await Promise.all([
    kp.from("tenants").select("id, name, slug, status, phone, plan_choice, demo_expires_at, subscription_until, subscription_note, created_at").order("created_at", { ascending: false }),
    kp.from("analysis_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    kp.from("credit_ledger").select("price_try, delta"),
    kp.from("analysis_requests").select("tenant_id"),
    kp.from("support_requests").select("tenant_id, status"),
  ]);

  if (tenantsResult.error) {
    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Kârdayım</h1>
        <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {describeKarpanelDbError(tenantsResult.error.message)}
        </p>
      </div>
    );
  }

  // Onay bekleyen başvurular (üye ol formundan) her zaman en üstte.
  const tenants = ((tenantsResult.data ?? []) as KarpanelTenant[]).sort(
    (a, b) => Number(b.status === "pending") - Number(a.status === "pending"),
  );
  const pendingCount = pendingResult.count ?? 0;
  const ledger = (ledgerResult.data ?? []) as { price_try: number | null; delta: number }[];
  const creditRevenue = ledger.reduce((sum, row) => sum + (row.price_try ? Number(row.price_try) : 0), 0);
  const activeCount = tenants.filter((tenant) => tenant.status === "active").length;
  const demoCount = tenants.filter((tenant) => tenant.status === "demo").length;
  const pendingApproval = tenants.filter((tenant) => tenant.status === "pending").length;

  // Müşteri başına sayaçlar: kaç analiz yaptırmış, kaç açık destek talebi var.
  const analysisByTenant = new Map<string, number>();
  for (const row of (analysesResult.data ?? []) as { tenant_id: string }[]) {
    analysisByTenant.set(row.tenant_id, (analysisByTenant.get(row.tenant_id) ?? 0) + 1);
  }
  const openSupportByTenant = new Map<string, number>();
  let openSupportTotal = 0;
  for (const row of (supportResult.data ?? []) as { tenant_id: string; status: string }[]) {
    if (row.status !== "open") continue;
    openSupportTotal += 1;
    openSupportByTenant.set(row.tenant_id, (openSupportByTenant.get(row.tenant_id) ?? 0) + 1);
  }

  const cards = [
    { label: "Müşteri", value: String(tenants.length) },
    { label: "Onay bekleyen başvuru", value: String(pendingApproval) },
    { label: "Aktif abone", value: String(activeCount) },
    { label: "Demo", value: String(demoCount) },
    { label: "Bekleyen analiz talebi", value: String(pendingCount) },
    { label: "Açık destek talebi", value: String(openSupportTotal) },
    { label: "Kredi satışı (toplam)", value: `${new Intl.NumberFormat("tr-TR").format(Math.round(creditRevenue))} ₺` },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Kârdayım</h1>
          <p className="mt-1 text-sm text-foreground/60">
            Kâr takip uygulamasının müşterileri, kredileri ve ayarları buradan yönetilir.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/karpanel/requests" className="rounded-lg border border-black/10 px-4 py-2 text-sm font-medium hover:bg-black/5">
            Analiz talepleri{pendingCount > 0 ? ` (${pendingCount})` : ""}
          </Link>
          <Link href="/dashboard/karpanel/settings" className="rounded-lg border border-black/10 px-4 py-2 text-sm font-medium hover:bg-black/5">
            Ayarlar
          </Link>
          <Link href="/dashboard/karpanel/new" className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90">
            Yeni müşteri
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border border-black/10 p-4">
            <p className="text-xs text-foreground/50">{card.label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-lg border border-black/10">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-black/10 text-left text-xs text-foreground/50">
              <th className="px-4 py-3 font-medium">Müşteri</th>
              <th className="px-4 py-3 font-medium">Durum</th>
              <th className="px-4 py-3 font-medium text-right">Analiz</th>
              <th className="px-4 py-3 font-medium text-right">Açık talep</th>
              <th className="px-4 py-3 font-medium">Demo bitişi</th>
              <th className="px-4 py-3 font-medium">Abonelik bitişi</th>
              <th className="px-4 py-3 font-medium">Kayıt</th>
            </tr>
          </thead>
          <tbody>
            {tenants.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-foreground/50">
                  Henüz müşteri yok. &quot;Yeni müşteri&quot; ile ilk mağazayı aç.
                </td>
              </tr>
            ) : (
              tenants.map((tenant) => (
                <tr key={tenant.id} className="border-b border-black/5 last:border-0 hover:bg-black/[0.02]">
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/karpanel/${tenant.id}`} className="font-medium underline-offset-2 hover:underline">
                      {tenant.name}
                    </Link>
                    <span className="ml-2 text-xs text-foreground/40">{tenant.slug}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_PILL[tenant.status]}`}>
                      {TENANT_STATUS_LABELS[tenant.status]}
                    </span>
                    {/* Onay beklerken "hemen abone olmak istiyorum" diyen
                        başvuru öne çıksın — para ödemeye hazır müşteri. */}
                    {tenant.status === "pending" && tenant.plan_choice === "monthly" ? (
                      <span className="ml-1.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                        abonelik istiyor
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{analysisByTenant.get(tenant.id) ?? 0}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {(openSupportByTenant.get(tenant.id) ?? 0) > 0 ? (
                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-900">
                        {openSupportByTenant.get(tenant.id)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{fmtDate(tenant.demo_expires_at)}</td>
                  <td className="px-4 py-3 tabular-nums">{fmtDate(tenant.subscription_until)}</td>
                  <td className="px-4 py-3 tabular-nums">{fmtDate(tenant.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
