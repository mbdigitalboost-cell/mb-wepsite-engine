import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { SupportRequestForm } from "./support-form";
import { PanelEmpty } from "../empty";

/** [karpanel] Talepler — müşteri yazar, MB cevaplar; geçmiş burada durur. */

const STATUS_PILL: Record<string, [label: string, cls: string]> = {
  open: ["Bekliyor", "kp-st-h"],
  answered: ["Cevaplandı", "kp-st-t"],
  closed: ["Kapandı", "kp-st-x"],
};

export default async function KarpanelSupportPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const { data: requests } = await kp
    .from("support_requests")
    .select("id, subject, message, status, admin_reply, created_at, replied_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div>
      <h1>Talepler</h1>
      <p className="kp-lead">Kredi yükleme, özellik isteği, sorun — ne olursa buradan yaz; cevabımız talebin altında görünür.</p>

      <div className="kp-panelbox">
        <h2>Yeni talep</h2>
        <SupportRequestForm />
      </div>

      <div className="kp-panelbox">
        <h2>Taleplerin</h2>
        {(requests ?? []).length === 0 ? (
          <PanelEmpty title="Henüz talep açmadın.">
            Kredi yüklemek, bir özellik istemek ya da takıldığın bir şeyi sormak için yukarıdaki formu kullan.
            Cevabımız talebin altında görünür.
          </PanelEmpty>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {(requests ?? []).map((request) => {
              const [label, cls] = STATUS_PILL[request.status] ?? ["?", "kp-st-x"];
              return (
                <div key={request.id} style={{ border: "1px solid #e7e8ea", borderRadius: 12, padding: 14, display: "grid", gap: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <b>{request.subject}</b>
                    <span>
                      <span className="kp-pill" style={{ background: "#f1f2f3", color: "#6c6e74", marginRight: 6 }}>{request.created_at.slice(0, 10)}</span>
                      <span className={`kp-pill ${cls}`}>{label}</span>
                    </span>
                  </div>
                  <p style={{ margin: 0, whiteSpace: "pre-wrap", color: "#3c3f46" }}>{request.message}</p>
                  {request.admin_reply ? (
                    <div className="kp-note" style={{ background: "#dff3e8", color: "#0b5f41" }}>
                      <b>Cevabımız{request.replied_at ? ` (${request.replied_at.slice(0, 10)})` : ""}:</b>{" "}
                      <span style={{ whiteSpace: "pre-wrap" }}>{request.admin_reply}</span>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
