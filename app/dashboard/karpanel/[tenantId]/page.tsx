import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  createKarpanelAdminClient,
  describeKarpanelDbError,
  TENANT_STATUS_LABELS,
  type KarpanelCreditEntry,
  type KarpanelTenant,
  type KarpanelTenantUser,
} from "../karpanel-db";
import { ApproveTenantForm } from "./approve-form";
import { TenantStatusForm } from "./tenant-status-form";
import { CreditForm } from "./credit-form";
import { AddTenantUserForm, ResetTenantUserPasswordForm } from "./tenant-user-forms";
import { SupportReplyForm } from "./support-reply-form";

/**
 * [panel] Kârdayım müşteri (tenant) detayı — Faz 2b: durum/demo/abonelik,
 * kredi yükleme + hareket dökümü, kullanıcılar. Profil e-postaları public
 * şemadaki profiles'tan AYRI istemciyle okunur; iki şema tek sorguda
 * buluşmaz (izolasyon).
 */

const dateFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric" });
const fmtDate = (value: string | null) => (value ? dateFmt.format(new Date(value)) : "—");
const toInputDate = (value: string | null) => (value ? new Date(value).toISOString().slice(0, 10) : "");

export default async function KarpanelTenantPage({ params }: { params: Promise<{ tenantId: string }> }) {
  await requireAdmin();
  const { tenantId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(tenantId)) notFound();

  const kp = createKarpanelAdminClient();
  const [tenantResult, usersResult, ledgerResult, packagesResult, planResult, analysesResult, supportResult, ordersCountResult] = await Promise.all([
    kp.from("tenants").select("*").eq("id", tenantId).maybeSingle(),
    kp.from("tenant_users").select("*").eq("tenant_id", tenantId).order("created_at"),
    kp.from("credit_ledger").select("*").eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(50),
    kp.from("settings").select("value").eq("key", "kredi_paketleri").maybeSingle(),
    kp.from("settings").select("value").eq("key", "abonelik").maybeSingle(),
    kp
      .from("analysis_requests")
      .select("id, url, kind, status, credit_cost, report_path, created_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(50),
    kp
      .from("support_requests")
      .select("id, subject, message, status, admin_reply, created_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(50),
    kp.from("orders").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
  ]);

  if (tenantResult.error) {
    return <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{describeKarpanelDbError(tenantResult.error.message)}</p>;
  }
  const tenant = tenantResult.data as KarpanelTenant | null;
  if (!tenant) notFound();

  const users = (usersResult.data ?? []) as KarpanelTenantUser[];
  const ledger = (ledgerResult.data ?? []) as KarpanelCreditEntry[];
  const analyses = (analysesResult.data ?? []) as {
    id: string;
    url: string;
    kind: string;
    status: string;
    credit_cost: number;
    report_path: string | null;
    created_at: string;
  }[];
  const supportRequests = (supportResult.data ?? []) as {
    id: string;
    subject: string;
    message: string;
    status: string;
    admin_reply: string | null;
    created_at: string;
  }[];
  const orderCount = ordersCountResult.count ?? 0;
  const openSupport = supportRequests.filter((request) => request.status === "open").length;
  const packages = ((packagesResult.data?.value as { adet: number; fiyat_try: number }[] | undefined) ?? []).slice(0, 10);
  // Onay formunun varsayılan demo süresi: tek kaynak settings 'abonelik'.demo_gun.
  const demoDaysRaw = Number((planResult.data?.value as { demo_gun?: number } | null)?.demo_gun);
  const demoDaysDefault = Number.isFinite(demoDaysRaw) && demoDaysRaw > 0 ? Math.min(demoDaysRaw, 365) : 7;
  const balance = ledger.reduce((sum, entry) => sum + entry.delta, 0);

  // E-postalar public.profiles'tan (ayrı istemci, ayrı şema — bilinçli).
  const platformAdmin = createSupabaseAdminClient();
  const authIds = users.map((member) => member.auth_user_id);
  let profileById = new Map<string, { email: string; fullName: string | null }>();
  if (authIds.length > 0) {
    const { data: profiles } = await platformAdmin.from("profiles").select("id, email, full_name").in("id", authIds);
    profileById = new Map((profiles ?? []).map((profile) => [profile.id, { email: profile.email, fullName: profile.full_name }]));
  }

  return (
    <div className="max-w-3xl">
      <Link href="/dashboard/karpanel" className="text-sm text-foreground/50 hover:text-foreground">← Kârdayım</Link>
      <div className="mt-2 flex flex-wrap items-baseline gap-3">
        <h1 className="text-xl font-semibold tracking-tight">{tenant.name}</h1>
        <span className="text-sm text-foreground/40">{tenant.slug}</span>
        <span className="text-sm text-foreground/60">{TENANT_STATUS_LABELS[tenant.status]}</span>
      </div>
      <p className="mt-1 text-sm text-foreground/60">
        Kayıt: {fmtDate(tenant.created_at)} · Kredi bakiyesi: <b className="tabular-nums">{balance}</b>
        {" "}· Sipariş: <b className="tabular-nums">{orderCount}</b> · Analiz: <b className="tabular-nums">{analyses.length}</b>
        {openSupport > 0 ? (
          <>
            {" "}· <span className="font-semibold text-rose-700">{openSupport} açık talep</span>
          </>
        ) : null}
        {tenant.phone ? (
          <>
            {" "}· Tel:{" "}
            <a className="underline underline-offset-2" href={`https://wa.me/${tenant.phone.replace(/\D/g, "").replace(/^0/, "90")}`} target="_blank" rel="noopener">
              {tenant.phone}
            </a>
          </>
        ) : null}
      </p>

      {tenant.status === "pending" ? (
        <section className="mt-6 rounded-lg border-2 border-rose-200 bg-rose-50/50 p-5">
          <h2 className="text-sm font-semibold tracking-tight">Üyelik başvurusu — onay bekliyor</h2>
          <p className="mt-1 text-xs text-foreground/60">
            Üye ol formundan geldi; sen onaylayana kadar uygulaması kilitli. Onaylayınca WhatsApp&apos;tan haber vermeyi unutma.
          </p>
          {/* Üye olurken seçtiği plan NİYETİ (karpanel.tenants.plan_choice).
              "monthly" ise müşteri parayı ödemeye hazır: ödeme bilgisini
              iletip aboneliği aşağıdan başlat. Ödeme otomatik alınmıyor. */}
          <p className="mt-2 text-sm">
            Seçtiği plan:{" "}
            {tenant.plan_choice === "monthly" ? (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                Hemen abonelik istiyor — ödeme bilgisi gönder
              </span>
            ) : (
              <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-xs font-semibold text-foreground/70">
                Önce denemek istiyor
              </span>
            )}
          </p>
          <div className="mt-4">
            <ApproveTenantForm tenantId={tenant.id} defaultDemoDays={demoDaysDefault} />
          </div>
        </section>
      ) : null}

      <section className="mt-6 rounded-lg border border-black/10 p-5">
        <h2 className="text-sm font-semibold tracking-tight">Durum, demo ve abonelik</h2>
        <div className="mt-4">
          <TenantStatusForm
            tenantId={tenant.id}
            status={tenant.status}
            demoExpiresAt={toInputDate(tenant.demo_expires_at)}
            subscriptionUntil={toInputDate(tenant.subscription_until)}
            subscriptionNote={tenant.subscription_note ?? ""}
          />
        </div>
      </section>

      <section className="mt-6 rounded-lg border border-black/10 p-5">
        <h2 className="text-sm font-semibold tracking-tight">Kredi yükle</h2>
        <p className="mt-1 text-xs text-foreground/50">
          Paket fiyatları Ayarlar&apos;dan gelir. Her hareket deftere yazılır; yanlış yükleme ters kayıtla düzeltilir.
        </p>
        <div className="mt-4">
          <CreditForm tenantId={tenant.id} packages={packages} />
        </div>
        <h3 className="mt-6 text-xs font-semibold text-foreground/50">Son hareketler</h3>
        <table className="mt-2 w-full text-sm">
          <tbody>
            {ledger.length === 0 ? (
              <tr><td className="py-3 text-foreground/50">Henüz kredi hareketi yok.</td></tr>
            ) : (
              ledger.map((entry) => (
                <tr key={entry.id} className="border-b border-black/5 last:border-0">
                  <td className={`py-2 pr-3 font-semibold tabular-nums ${entry.delta > 0 ? "text-emerald-700" : "text-red-600"}`}>
                    {entry.delta > 0 ? `+${entry.delta}` : entry.delta}
                  </td>
                  <td className="py-2 pr-3">{entry.reason}{entry.package ? ` · ${entry.package}` : ""}</td>
                  <td className="py-2 pr-3 tabular-nums text-foreground/60">
                    {entry.price_try ? `${new Intl.NumberFormat("tr-TR").format(Number(entry.price_try))} ₺` : "—"}
                  </td>
                  <td className="py-2 tabular-nums text-foreground/50">{fmtDate(entry.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <section className="mt-6 rounded-lg border border-black/10 p-5">
        <h2 className="text-sm font-semibold tracking-tight">
          Destek talepleri{openSupport > 0 ? <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-900">{openSupport} açık</span> : null}
        </h2>
        {supportRequests.length === 0 ? (
          <p className="mt-3 text-sm text-foreground/50">Henüz talep yok.</p>
        ) : (
          <div className="mt-3 grid gap-4">
            {supportRequests.map((request) => (
              <div key={request.id} className={`rounded-lg border p-4 ${request.status === "open" ? "border-rose-200 bg-rose-50/40" : "border-black/10"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <b>{request.subject}</b>
                  <span className="text-xs text-foreground/50">{fmtDate(request.created_at)} · {request.status === "open" ? "Bekliyor" : request.status === "answered" ? "Cevaplandı" : "Kapandı"}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/80">{request.message}</p>
                <SupportReplyForm requestId={request.id} adminReply={request.admin_reply ?? ""} status={request.status} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-lg border border-black/10 p-5">
        <h2 className="text-sm font-semibold tracking-tight">Pazar Radarı geçmişi</h2>
        <p className="mt-1 text-xs text-foreground/50">
          Bu müşterinin analiz ettirdiği siteler. Bekleyenleri <Link href="/dashboard/karpanel/requests" className="underline underline-offset-2">kuyruktan</Link> işle.
        </p>
        {analyses.length === 0 ? (
          <p className="mt-3 text-sm text-foreground/50">Henüz analiz talebi yok.</p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <tbody>
              {analyses.map((analysis) => (
                <tr key={analysis.id} className="border-b border-black/5 last:border-0">
                  <td className="max-w-[220px] truncate py-2 pr-3" title={analysis.url}>{analysis.url}</td>
                  <td className="py-2 pr-3 text-foreground/60">{analysis.kind === "deep" ? "Derin" : "Lite"}</td>
                  <td className="py-2 pr-3 tabular-nums text-foreground/60">{analysis.credit_cost} kredi</td>
                  <td className="py-2 pr-3">
                    {analysis.status === "done" ? (
                      analysis.report_path ? (
                        <a className="text-emerald-700 underline underline-offset-2" href={analysis.report_path} target="_blank" rel="noopener">Rapor</a>
                      ) : "Hazır"
                    ) : analysis.status === "pending" ? "Sırada" : analysis.status === "processing" ? "Hazırlanıyor" : "Yapılamadı"}
                  </td>
                  <td className="py-2 tabular-nums text-foreground/50">{fmtDate(analysis.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-6 rounded-lg border border-black/10 p-5">
        <h2 className="text-sm font-semibold tracking-tight">Kullanıcılar</h2>
        <table className="mt-3 w-full text-sm">
          <tbody>
            {users.map((member) => {
              const profile = profileById.get(member.auth_user_id);
              return (
                <tr key={member.id} className="border-b border-black/5 last:border-0">
                  <td className="py-2 pr-3">
                    <span className="font-medium">{profile?.fullName ?? "—"}</span>
                    <span className="ml-2 text-foreground/50">{profile?.email ?? member.auth_user_id}</span>
                  </td>
                  <td className="py-2 pr-3 text-foreground/60">{member.role === "owner" ? "Sahip" : "Personel"}</td>
                  <td className="py-2 text-right">
                    <ResetTenantUserPasswordForm tenantId={tenant.id} authUserId={member.auth_user_id} email={profile?.email ?? ""} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <h3 className="mt-5 text-xs font-semibold text-foreground/50">Kullanıcı ekle</h3>
        <div className="mt-2">
          <AddTenantUserForm tenantId={tenant.id} />
        </div>
      </section>
    </div>
  );
}
