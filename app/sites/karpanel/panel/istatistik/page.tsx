import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { PanelEmpty } from "../empty";

/**
 * [karpanel] İstatistik — şehir ve durum kırılımı.
 * Kapıda ödeme işinde asıl soru "hangi şehir teslim alıyor, hangisi iade
 * yiyor": şehir tablosu teslim/iade oranlarıyla sıralanır. (81 il haritası
 * sonraki adım; önce doğru sayılar.)
 */

const TL = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const isoDaysAgo = (days: number) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
const PERIODS = [30, 90] as const;
const STATUSES = ["Hazırlanıyor", "Kargoda", "Teslim", "İade", "İptal"] as const;
const STATUS_PILL: Record<string, string> = { Hazırlanıyor: "kp-st-h", Kargoda: "kp-st-k", Teslim: "kp-st-t", İade: "kp-st-i", İptal: "kp-st-x" };

interface CityRow {
  city: string;
  orders: number;
  delivered: number;
  returned: number;
  revenue: number;
}

export default async function KarpanelStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ gun?: string }>;
}) {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const params = await searchParams;
  const days = PERIODS.find((candidate) => String(candidate) === params.gun) ?? 30;

  const kp = await createKarpanelDataClient();
  const { data: orders } = await kp
    .from("orders")
    .select("city, status, total")
    .eq("tenant_id", tenantId)
    .gte("ordered_at", isoDaysAgo(days - 1))
    .limit(5000);

  const statusCounts = new Map<string, number>();
  const cities = new Map<string, CityRow>();
  let finished = 0;
  let delivered = 0;
  for (const order of orders ?? []) {
    statusCounts.set(order.status, (statusCounts.get(order.status) ?? 0) + 1);
    if (order.status === "Teslim" || order.status === "İade") {
      finished += 1;
      if (order.status === "Teslim") delivered += 1;
    }
    const name = order.city?.trim() ? order.city.trim().toLocaleUpperCase("tr") : "BİLİNMİYOR";
    const city = cities.get(name) ?? { city: name, orders: 0, delivered: 0, returned: 0, revenue: 0 };
    city.orders += 1;
    if (order.status === "Teslim") city.delivered += 1;
    if (order.status === "İade") city.returned += 1;
    if (order.status !== "İade" && order.status !== "İptal") city.revenue += Number(order.total);
    cities.set(name, city);
  }
  const cityList = [...cities.values()].sort((a, b) => b.orders - a.orders).slice(0, 20);
  const maxCityOrders = Math.max(1, ...cityList.map((city) => city.orders));
  const totalOrders = (orders ?? []).length;
  const deliveryRate = finished > 0 ? Math.round((delivered / finished) * 100) : null;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div>
          <h1>İstatistik</h1>
          <p className="kp-lead">Hangi şehir teslim alıyor, hangisi iade yiyor — reklam hedeflemeni buna göre ayarla.</p>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {PERIODS.map((period) => (
            <a key={period} className={`kp-btn kp-sm${period === days ? " kp-pri" : ""}`} href={period === 30 ? "/panel/istatistik" : `/panel/istatistik?gun=${period}`}>
              {period} gün
            </a>
          ))}
        </div>
      </div>

      <div className="kp-kpis">
        <div className="kp-kpi"><div className="l">Sipariş ({days} gün)</div><div className="v">{totalOrders}</div></div>
        <div className="kp-kpi"><div className="l">Teslim oranı (sonuçlananlarda)</div><div className={`v ${deliveryRate !== null && deliveryRate < 70 ? "kp-neg" : "kp-pos"}`}>{deliveryRate === null ? "—" : `%${deliveryRate}`}</div></div>
        {STATUSES.map((status) => (
          <div key={status} className="kp-kpi"><div className="l"><span className={`kp-pill ${STATUS_PILL[status]}`}>{status}</span></div><div className="v">{statusCounts.get(status) ?? 0}</div></div>
        ))}
      </div>

      <div className="kp-panelbox" style={{ overflowX: "auto" }}>
        <h2>Şehirler</h2>
        {cityList.length === 0 ? (
          <PanelEmpty title="Bu dönemde sipariş yok.">
            Şehir kırılımı siparişlerin teslim adresinden çıkar. Dönemi genişlet ya da sipariş geldikçe geri gel.
          </PanelEmpty>
        ) : (
          <table className="kp-table" style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>Şehir</th><th style={{ minWidth: 140 }}></th>
                <th style={{ textAlign: "right" }}>Sipariş</th>
                <th style={{ textAlign: "right" }}>Teslim</th>
                <th style={{ textAlign: "right" }}>İade</th>
                <th style={{ textAlign: "right" }}>Ciro</th>
              </tr>
            </thead>
            <tbody>
              {cityList.map((city) => (
                <tr key={city.city}>
                  <td style={{ fontWeight: 600 }}>{city.city}</td>
                  <td>
                    <span className="kp-bar-track" style={{ display: "block" }}>
                      <i className={city.returned > city.delivered ? "neg" : ""} style={{ left: 0, width: `${(city.orders / maxCityOrders) * 100}%` }} />
                    </span>
                  </td>
                  <td className="kp-num" style={{ textAlign: "right" }}>{city.orders}</td>
                  <td className="kp-num kp-pos" style={{ textAlign: "right" }}>{city.delivered}</td>
                  <td className={`kp-num ${city.returned > 0 ? "kp-neg" : ""}`} style={{ textAlign: "right" }}>{city.returned}</td>
                  <td className="kp-num" style={{ textAlign: "right" }}>{TL.format(city.revenue)} ₺</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
