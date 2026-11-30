import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { OrderRowForm } from "./order-row-form";

/** [karpanel] Siparişler — Faz 3: liste + satırda durum/kapıda onay güncelleme. */
const TL = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const STATUS_PILL: Record<string, string> = {
  Hazırlanıyor: "kp-st-h",
  Kargoda: "kp-st-k",
  Teslim: "kp-st-t",
  İade: "kp-st-i",
  İptal: "kp-st-x",
};

export default async function KarpanelOrdersPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const { data: orders } = await kp
    .from("orders")
    .select("id, order_no, ordered_at, channel, customer_name, city, total, status, cod, cod_confirmation")
    .eq("tenant_id", tenantId)
    .order("ordered_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div>
          <h1>Siparişler</h1>
          <p className="kp-lead">Durumu değiştirdiğin an kâr hesabına işler (İade = çift kargo, İptal = sayılmaz).</p>
        </div>
        <a className="kp-btn kp-pri" href="/panel/siparisler/yeni">+ Yeni sipariş</a>
      </div>

      <div className="kp-panelbox" style={{ overflowX: "auto" }}>
        {(orders ?? []).length === 0 ? (
          <p style={{ color: "#5d6476", margin: 0 }}>
            Henüz sipariş yok. <a href="/panel/siparisler/yeni" style={{ fontWeight: 600 }}>İlk siparişini gir</a> — 30 saniye sürer.
          </p>
        ) : (
          <table className="kp-table" style={{ minWidth: 760 }}>
            <thead>
              <tr>
                <th>Tarih</th><th>No</th><th>Müşteri</th><th>Şehir</th><th>Kanal</th>
                <th style={{ textAlign: "right" }}>Tutar</th><th>Durum</th><th>Güncelle</th>
              </tr>
            </thead>
            <tbody>
              {(orders ?? []).map((order) => (
                <tr key={order.id}>
                  <td className="kp-num">{order.ordered_at}</td>
                  <td className="kp-num">{order.order_no}</td>
                  <td>{order.customer_name ?? "—"}</td>
                  <td>{order.city ?? "—"}</td>
                  <td>{order.channel}</td>
                  <td className="kp-num" style={{ textAlign: "right" }}>{TL.format(Number(order.total))} ₺</td>
                  <td>
                    <span className={`kp-pill ${STATUS_PILL[order.status] ?? "kp-st-x"}`}>{order.status}</span>
                    {order.cod ? (
                      <span className={`kp-pill ${order.cod_confirmation === "Onaylandı" ? "kp-st-t" : order.cod_confirmation === "Ulaşılamadı" ? "kp-st-i" : "kp-st-h"}`} style={{ marginLeft: 6 }}>
                        KÖ: {order.cod_confirmation}
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <OrderRowForm orderId={order.id} status={order.status} codConfirmation={order.cod_confirmation} cod={order.cod} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
