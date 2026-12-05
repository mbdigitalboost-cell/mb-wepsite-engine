import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import {
  createKarpanelAdminClient,
  describeKarpanelDbError,
  type KarpanelAnalysisRequest,
  type KarpanelTenant,
} from "../karpanel-db";
import { RequestForm } from "./request-form";

/**
 * [panel] Pazar Radarı talep kuyruğu (concierge) — Faz 2b iskeleti:
 * müşteri uygulamadan talep açar (Faz 5), admin burada durumunu yönetir ve
 * rapor linkini girer. Kredi düşümü Faz 5'te talep açılırken yapılacak.
 */

const dateFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const STATUS_LABEL: Record<string, string> = { pending: "Bekliyor", processing: "Hazırlanıyor", done: "Tamamlandı", rejected: "Reddedildi" };

export default async function KarpanelRequestsPage() {
  await requireAdmin();
  const kp = createKarpanelAdminClient();
  const [requestsResult, tenantsResult] = await Promise.all([
    kp.from("analysis_requests").select("*").order("created_at", { ascending: false }).limit(100),
    kp.from("tenants").select("id, name"),
  ]);

  if (requestsResult.error) {
    return <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{describeKarpanelDbError(requestsResult.error.message)}</p>;
  }
  const requests = (requestsResult.data ?? []) as KarpanelAnalysisRequest[];
  const tenantName = new Map(((tenantsResult.data ?? []) as Pick<KarpanelTenant, "id" | "name">[]).map((tenant) => [tenant.id, tenant.name]));

  return (
    <div className="max-w-3xl">
      <Link href="/dashboard/karpanel" className="text-sm text-foreground/50 hover:text-foreground">← Kârdayım</Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">Pazar Radarı talepleri</h1>
      <p className="mt-1 text-sm text-foreground/60">
        Müşterinin istediği rakip analizleri. Raporu hazırlayıp linkini girince müşteri uygulamada görür.
      </p>

      <div className="mt-6 space-y-4">
        {requests.length === 0 ? (
          <p className="rounded-lg border border-black/10 p-6 text-sm text-foreground/50">
            Henüz talep yok. Talepler müşteri uygulamasından açılır (Faz 5).
          </p>
        ) : (
          requests.map((request) => (
            <div key={request.id} className="rounded-lg border border-black/10 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <div>
                  <b>{tenantName.get(request.tenant_id) ?? "—"}</b>
                  <span className="ml-2 break-all text-foreground/60">{request.url}</span>
                </div>
                <span className="text-xs text-foreground/50">
                  {(request.market ?? "tr").toUpperCase()} · {request.kind === "deep" ? "Derin" : "Lite"} ·{" "}
                  {STATUS_LABEL[request.status]} · {dateFmt.format(new Date(request.created_at))}
                </span>
              </div>
              <div className="mt-3">
                <RequestForm
                  requestId={request.id}
                  status={request.status}
                  adminNote={request.admin_note ?? ""}
                  reportPath={request.report_path ?? ""}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
