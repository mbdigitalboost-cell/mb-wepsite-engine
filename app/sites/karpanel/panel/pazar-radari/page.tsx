import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { AnalysisRequestForm } from "./request-form";

/**
 * [karpanel] Pazar Radarı — rakip/ürün analizi talebi (concierge).
 * Müşteri adresi verir, kredi sunucuda düşer, MB ekibi raporu hazırlayıp
 * panelden yükler; rapor linki burada görünür. Kurallar settings'ten.
 */

const STATUS_PILL: Record<string, [label: string, cls: string]> = {
  pending: ["Sırada", "kp-st-h"],
  processing: ["Hazırlanıyor", "kp-st-k"],
  done: ["Hazır", "kp-st-t"],
  rejected: ["Yapılamadı", "kp-st-i"],
};

export default async function KarpanelMarketRadarPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const [ledgerResult, requestsResult, rulesResult] = await Promise.all([
    kp.from("credit_ledger").select("delta").eq("tenant_id", tenantId),
    kp
      .from("analysis_requests")
      .select("id, url, kind, status, credit_cost, report_path, admin_note, created_at, completed_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(50),
    kp.from("settings").select("value").eq("key", "kredi_kurallari").maybeSingle(),
  ]);

  const balance = (ledgerResult.data ?? []).reduce((sum, entry) => sum + entry.delta, 0);
  const requests = requestsResult.data ?? [];
  const rules = (rulesResult.data?.value ?? {}) as { gunluk_derin?: number; aylik_lite?: number; cache_gun?: number };

  return (
    <div>
      <h1>Pazar Radarı</h1>
      <p className="kp-lead">
        Rakibinin sitesini ya da aklındaki ürünü ver; ekibimiz reklam kütüphanesi, pazar yeri ve site verisiyle derin analiz
        raporu hazırlasın: talep görüyor mu, kim satıyor, hangi reklam dönüyor, girmeye değer mi.
      </p>

      <div className="kp-kpis">
        <div className="kp-kpi"><div className="l">Kredi bakiyen</div><div className={`v ${balance <= 0 ? "kp-neg" : ""}`}>{balance}</div></div>
        <div className="kp-kpi"><div className="l">Günlük derin hakkı</div><div className="v">{rules.gunluk_derin ?? 3}</div></div>
        <div className="kp-kpi"><div className="l">Aylık Lite (dahil)</div><div className="v">{rules.aylik_lite ?? 2}</div></div>
      </div>
      <p className="kp-sub" style={{ marginTop: 8 }}>
        Aynı site {rules.cache_gun ?? 30} gün içinde tekrar istenirse kredi düşmez. Kredi yüklemek için bize yaz — panelden saniyede tanımlanır.
      </p>

      <div className="kp-panelbox">
        <h2>Yeni analiz talebi</h2>
        <AnalysisRequestForm />
      </div>

      <div className="kp-panelbox" style={{ overflowX: "auto" }}>
        <h2>Taleplerin</h2>
        {requests.length === 0 ? (
          <p style={{ color: "#5d6476", margin: 0 }}>Henüz talep yok — ilk analizini yukarıdan iste.</p>
        ) : (
          <table className="kp-table" style={{ minWidth: 640 }}>
            <thead>
              <tr><th>Tarih</th><th>Adres</th><th>Tür</th><th style={{ textAlign: "right" }}>Kredi</th><th>Durum</th><th>Rapor</th></tr>
            </thead>
            <tbody>
              {requests.map((request) => {
                const [label, cls] = STATUS_PILL[request.status] ?? ["?", "kp-st-x"];
                return (
                  <tr key={request.id}>
                    <td className="kp-num">{request.created_at.slice(0, 10)}</td>
                    <td style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{request.url}</td>
                    <td>{request.kind === "deep" ? "Derin" : "Lite"}</td>
                    <td className="kp-num" style={{ textAlign: "right" }}>{request.credit_cost}</td>
                    <td>
                      <span className={`kp-pill ${cls}`}>{label}</span>
                      {request.status === "rejected" && request.admin_note ? (
                        <span className="kp-sub" style={{ display: "block", marginTop: 4 }}>{request.admin_note}</span>
                      ) : null}
                    </td>
                    <td>
                      {request.status === "done" && request.report_path ? (
                        <a className="kp-btn kp-sm" href={request.report_path} target="_blank" rel="noopener noreferrer">Raporu aç</a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
