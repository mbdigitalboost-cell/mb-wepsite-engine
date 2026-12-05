import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { PanelEmpty } from "../empty";

/**
 * [karpanel] Alıcılar — siparişlerden türetilen müşteri listesi.
 * Aynı telefon (yoksa aynı isim) tek alıcı sayılır; sipariş sayısı, toplam
 * ciro, iade/iptal ve "ulaşılamadı" geçmişi gösterilir. Ayrı bir alıcı
 * tablosu YOKTUR: kaynak her zaman siparişlerdir, senkron sorunu olmaz.
 */

const TL = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });

interface Buyer {
  key: string;
  name: string;
  phone: string | null;
  city: string | null;
  orders: number;
  delivered: number;
  returned: number;
  cancelled: number;
  unreachable: number;
  total: number;
  lastDate: string;
}

export default async function KarpanelBuyersPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const { data: orders } = await kp
    .from("orders")
    .select("customer_name, phone, city, status, cod_confirmation, total, ordered_at")
    .eq("tenant_id", tenantId)
    .order("ordered_at", { ascending: false })
    .limit(2000);

  const buyers = new Map<string, Buyer>();
  for (const order of orders ?? []) {
    const phone = order.phone?.trim() || null;
    const name = order.customer_name?.trim() || "";
    const key = phone ? `p:${phone.replace(/\D/g, "")}` : name ? `n:${name.toLocaleLowerCase("tr")}` : null;
    if (!key) continue; // isimsiz-telefonsuz sipariş alıcı sayılmaz
    const buyer = buyers.get(key) ?? {
      key,
      name: name || "—",
      phone,
      city: order.city,
      orders: 0,
      delivered: 0,
      returned: 0,
      cancelled: 0,
      unreachable: 0,
      total: 0,
      lastDate: order.ordered_at,
    };
    buyer.orders += 1;
    if (order.status === "Teslim") buyer.delivered += 1;
    if (order.status === "İade") buyer.returned += 1;
    if (order.status === "İptal") buyer.cancelled += 1;
    if (order.cod_confirmation === "Ulaşılamadı") buyer.unreachable += 1;
    if (order.status !== "İptal" && order.status !== "İade") buyer.total += Number(order.total);
    if (!buyer.name || buyer.name === "—") buyer.name = name || buyer.name;
    buyers.set(key, buyer);
  }
  const list = [...buyers.values()].sort((a, b) => b.total - a.total);
  const risky = list.filter((buyer) => buyer.returned + buyer.unreachable > 0).length;

  return (
    <div>
      <h1>Alıcılar</h1>
      <p className="kp-lead">Siparişlerinden türetilir (aynı telefon = aynı alıcı). İade veya ulaşılamama geçmişi olanlar işaretlidir — şüphelendiğinde numarayı <a href="/panel/red-kalkani" style={{ fontWeight: 600 }}>Red Kalkanı</a>&apos;ndan sorgula.</p>

      <div className="kp-kpis">
        <div className="kp-kpi"><div className="l">Alıcı</div><div className="v">{list.length}</div></div>
        <div className="kp-kpi"><div className="l">Riskli geçmişi olan</div><div className={`v ${risky > 0 ? "kp-neg" : ""}`}>{risky}</div></div>
      </div>

      <div className="kp-panelbox" style={{ overflowX: "auto" }}>
        {list.length === 0 ? (
          <PanelEmpty title="Henüz alıcı listesi oluşmadı." actions={[{ href: "/panel/siparisler", label: "Siparişlere git" }]}>
            Alıcılar siparişlerden türetilir: aynı telefon aynı kişi sayılır. Siparişlere müşteri adı ve telefonu
            girdikçe kimin kaç kez aldığı ve kimin iade ettiği burada birikir.
          </PanelEmpty>
        ) : (
          <table className="kp-table" style={{ minWidth: 720 }}>
            <thead>
              <tr>
                <th>Alıcı</th><th>Telefon</th><th>Şehir</th>
                <th style={{ textAlign: "right" }}>Sipariş</th>
                <th style={{ textAlign: "right" }}>Ciro</th>
                <th>Geçmiş</th><th>Son sipariş</th>
              </tr>
            </thead>
            <tbody>
              {list.map((buyer) => (
                <tr key={buyer.key}>
                  <td style={{ fontWeight: 600 }}>{buyer.name}</td>
                  <td className="kp-num">{buyer.phone ?? "—"}</td>
                  <td>{buyer.city ?? "—"}</td>
                  <td className="kp-num" style={{ textAlign: "right" }}>{buyer.orders}</td>
                  <td className="kp-num" style={{ textAlign: "right" }}>{TL.format(buyer.total)} ₺</td>
                  <td>
                    {buyer.delivered > 0 ? <span className="kp-pill kp-st-t">{buyer.delivered} teslim</span> : null}{" "}
                    {buyer.returned > 0 ? <span className="kp-pill kp-st-i">{buyer.returned} iade</span> : null}{" "}
                    {buyer.unreachable > 0 ? <span className="kp-pill kp-st-i">{buyer.unreachable} ulaşılamadı</span> : null}{" "}
                    {buyer.cancelled > 0 ? <span className="kp-pill kp-st-x">{buyer.cancelled} iptal</span> : null}
                  </td>
                  <td className="kp-num">{buyer.lastDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
