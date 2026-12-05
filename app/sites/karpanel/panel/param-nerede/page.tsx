import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { orderProfit, summarize, type ProfitOrderInput } from "@/lib/profit/engine";
import { PanelEmpty } from "../empty";

/**
 * [karpanel] Param Nerede? — dönem seçimli para akışı.
 * "Kâr var görünüyor ama hesapta para yok" sorusunun ekranı: kesinleşen
 * (teslim edilmiş) net, yoldaki (tahmini) net, kapıda bekleyen tahsilat,
 * iade kaybı ve kanal kırılımı. Motor kuralları ortak (lib/profit).
 */

const TL = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const money = (value: number) => `${value < 0 ? "−" : ""}${TL.format(Math.abs(Math.round(value)))} ₺`;
const isoDaysAgo = (days: number) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
const PERIODS = [7, 30, 90] as const;

export default async function KarpanelMoneyPage({
  searchParams,
}: {
  searchParams: Promise<{ gun?: string }>;
}) {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const params = await searchParams;
  const days = PERIODS.find((candidate) => String(candidate) === params.gun) ?? 30;
  const start = isoDaysAgo(days - 1);
  const end = isoDaysAgo(0);

  const kp = await createKarpanelDataClient();
  const [ordersResult, itemsResult, adsResult] = await Promise.all([
    kp
      .from("orders")
      .select("id, ordered_at, channel, status, total, shipping_cost, payment_fee, cod, cod_confirmation")
      .eq("tenant_id", tenantId)
      .gte("ordered_at", start),
    kp.from("order_items").select("order_id, qty, unit_cost").eq("tenant_id", tenantId),
    kp.from("ad_spend").select("spend_date, amount").eq("tenant_id", tenantId).gte("spend_date", start),
  ]);

  const orders = ordersResult.data ?? [];
  const costByOrder = new Map<string, number>();
  for (const item of itemsResult.data ?? []) {
    costByOrder.set(item.order_id, (costByOrder.get(item.order_id) ?? 0) + Number(item.qty) * Number(item.unit_cost));
  }
  const adsByDay = new Map<string, number>();
  for (const ad of adsResult.data ?? []) {
    adsByDay.set(ad.spend_date, (adsByDay.get(ad.spend_date) ?? 0) + Number(ad.amount));
  }
  const toEngine = (order: (typeof orders)[number]): ProfitOrderInput => ({
    orderedAt: order.ordered_at,
    status: order.status,
    total: Number(order.total),
    shippingCost: Number(order.shipping_cost),
    paymentFee: Number(order.payment_fee),
    itemsCost: costByOrder.get(order.id) ?? 0,
  });

  const summary = summarize(orders.map(toEngine), adsByDay, start, end);
  const t = summary.totals;

  let realizedNet = 0; // teslim edilmiş (kesin) + iade kaybı
  let estimatedNet = 0; // yolda/hazırlanıyor (tahmini)
  let returnLoss = 0;
  let codPending = 0; // kapıda bekleyen tahsilat (yoldaki ciro)
  const channels = new Map<string, { orders: number; revenue: number; net: number }>();
  for (const order of orders) {
    const profit = orderProfit(toEngine(order));
    if (!profit.counted) continue;
    if (profit.estimated) estimatedNet += profit.net;
    else realizedNet += profit.net;
    if (order.status === "İade") returnLoss += -profit.net;
    if (order.cod && order.status !== "Teslim" && order.status !== "İade" && order.status !== "İptal") {
      codPending += Number(order.total);
    }
    const channel = channels.get(order.channel) ?? { orders: 0, revenue: 0, net: 0 };
    channel.orders += 1;
    channel.revenue += profit.revenue;
    channel.net += profit.net;
    channels.set(order.channel, channel);
  }
  const adTotal = t.adSpend;
  const channelList = [...channels.entries()].sort((a, b) => b[1].revenue - a[1].revenue);

  const ladderMax = Math.max(1, t.revenue, Math.abs(t.net));
  const ladder = [
    { label: "Ciro", value: t.revenue, cls: "rev" },
    { label: "Ürün maliyeti", value: t.productCost, cls: "" },
    { label: "Kargo", value: t.shipping, cls: "" },
    { label: "Komisyon", value: t.fees, cls: "" },
    { label: "Reklam", value: t.adSpend, cls: "" },
    { label: "Net kâr", value: t.net, cls: "net" },
  ];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div>
          <h1>Param Nerede?</h1>
          <p className="kp-lead">Kâr görünüyor ama hesapta yok mu? Paranın kesinleşen, yoldaki ve kaybedilen kısımları burada.</p>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {PERIODS.map((period) => (
            <a key={period} className={`kp-btn kp-sm${period === days ? " kp-pri" : ""}`} href={period === 30 ? "/panel/param-nerede" : `/panel/param-nerede?gun=${period}`}>
              {period} gün
            </a>
          ))}
        </div>
      </div>

      <div className="kp-kpis">
        <div className="kp-kpi"><div className="l">Kesinleşen net (teslim + iade sonrası)</div><div className={`v ${realizedNet < 0 ? "kp-neg" : "kp-pos"}`}>{money(realizedNet - adTotal)}</div></div>
        <div className="kp-kpi"><div className="l">Yoldaki net (tahmini)</div><div className="v" style={{ opacity: 0.75 }}>{money(estimatedNet)} ~</div></div>
        <div className="kp-kpi"><div className="l">Kapıda bekleyen tahsilat</div><div className="v">{money(codPending)}</div></div>
        <div className="kp-kpi"><div className="l">İade kaybı</div><div className={`v ${returnLoss > 0 ? "kp-neg" : ""}`}>{money(-returnLoss)}</div></div>
        <div className="kp-kpi"><div className="l">Reklam</div><div className="v">{money(-adTotal)}</div></div>
      </div>
      <p className="kp-sub" style={{ marginTop: 8 }}>Kesinleşen net&apos;ten dönem reklam harcamasının tamamı düşülür; yoldaki net teslim edilince kesinleşir.</p>

      <div className="kp-panelbox">
        <h2>Param nereye gitti? ({days} gün)</h2>
        <div className="kp-ladder">
          {ladder.map((row) => (
            <div key={row.label} className={`kp-lr ${row.cls}`}>
              <span>{row.label}</span>
              <span className="bar"><i style={{ width: `${(Math.abs(row.value) / ladderMax) * 100}%` }} /></span>
              <span className={`kp-num ${row.cls === "net" ? (row.value < 0 ? "kp-neg" : "kp-pos") : ""}`}>{money(row.value)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="kp-panelbox" style={{ overflowX: "auto" }}>
        <h2>Kanal kırılımı</h2>
        {channelList.length === 0 ? (
          <PanelEmpty title="Bu dönemde sipariş yok.">
            Kanal kırılımı siparişlerden çıkar. Dönemi genişletmeyi dene.
          </PanelEmpty>
        ) : (
          <table className="kp-table" style={{ minWidth: 480 }}>
            <thead>
              <tr><th>Kanal</th><th style={{ textAlign: "right" }}>Sipariş</th><th style={{ textAlign: "right" }}>Ciro</th><th style={{ textAlign: "right" }}>Net (reklamsız)</th></tr>
            </thead>
            <tbody>
              {channelList.map(([name, channel]) => (
                <tr key={name}>
                  <td style={{ fontWeight: 600 }}>{name}</td>
                  <td className="kp-num" style={{ textAlign: "right" }}>{channel.orders}</td>
                  <td className="kp-num" style={{ textAlign: "right" }}>{money(channel.revenue)}</td>
                  <td className={`kp-num ${channel.net < 0 ? "kp-neg" : "kp-pos"}`} style={{ textAlign: "right" }}>{money(channel.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
