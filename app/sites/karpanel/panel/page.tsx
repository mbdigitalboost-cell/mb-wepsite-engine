import { loadKarpanelSession, createKarpanelDataClient } from "@/lib/sites/karpanel/auth";
import { summarize, type ProfitOrderInput } from "@/lib/profit/engine";

/**
 * [karpanel] Genel bakış — Faz 3: GERÇEK net kâr. Siparişler + kalem
 * maliyetleri + gün bazlı reklam harcaması kâr motoruna (lib/profit, markasız)
 * verilir; son 30 günün özeti, son 14 günün günlük çubukları ve "param
 * nereye gitti" merdiveni çizilir. Teslim edilmemiş siparişlerin olduğu
 * günler soluk (tahmini) görünür. Oturum/kilit kapıları layout'ta.
 */

const TL = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const money = (value: number) => `${value < 0 ? "−" : ""}${TL.format(Math.abs(Math.round(value)))} ₺`;
const dayLabel = (iso: string) => {
  const [, month, day] = iso.split("-");
  return `${Number(day)}.${Number(month)}`;
};
const isoDaysAgo = (days: number) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);

export default async function KarpanelOverviewPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null; // layout kapıları zaten yönlendirdi

  const start = isoDaysAgo(29);
  const end = isoDaysAgo(0);
  const kp = await createKarpanelDataClient();
  const [ordersResult, itemsResult, adsResult] = await Promise.all([
    kp
      .from("orders")
      .select("id, ordered_at, status, total, shipping_cost, payment_fee, cod, cod_confirmation")
      .eq("tenant_id", tenantId)
      .gte("ordered_at", start),
    kp.from("order_items").select("order_id, qty, unit_cost").eq("tenant_id", tenantId),
    kp.from("ad_spend").select("spend_date, amount").eq("tenant_id", tenantId).gte("spend_date", start),
  ]);

  const orders = ordersResult.data ?? [];
  const orderIds = new Set(orders.map((order) => order.id));
  const costByOrder = new Map<string, number>();
  // Maliyeti girilmemiş kalem, o siparişin kârını OLDUĞUNDAN BÜYÜK gösterir.
  const ordersMissingCost = new Set<string>();
  for (const item of itemsResult.data ?? []) {
    costByOrder.set(item.order_id, (costByOrder.get(item.order_id) ?? 0) + Number(item.qty) * Number(item.unit_cost));
    if (!(Number(item.unit_cost) > 0) && orderIds.has(item.order_id)) ordersMissingCost.add(item.order_id);
  }
  const adsByDay = new Map<string, number>();
  for (const ad of adsResult.data ?? []) {
    adsByDay.set(ad.spend_date, (adsByDay.get(ad.spend_date) ?? 0) + Number(ad.amount));
  }

  const engineOrders: ProfitOrderInput[] = orders.map((order) => ({
    orderedAt: order.ordered_at,
    status: order.status,
    total: Number(order.total),
    shippingCost: Number(order.shipping_cost),
    paymentFee: Number(order.payment_fee),
    itemsCost: costByOrder.get(order.id) ?? 0,
  }));
  const summary = summarize(engineOrders, adsByDay, start, end);
  const today = summary.days.at(-1);
  const last7 = summary.days.slice(-7);
  const net7 = last7.reduce((sum, day) => sum + day.net, 0);
  const pendingCod = orders.filter(
    (order) => order.cod && order.cod_confirmation === "Bekliyor" && order.status !== "İptal" && order.status !== "İade",
  ).length;

  const bars = summary.days.slice(-14);
  const barMax = Math.max(1, ...bars.map((day) => Math.abs(day.net)));
  const t = summary.totals;
  const ladderMax = Math.max(1, t.revenue, Math.abs(t.net));
  const ladder = [
    { label: "Ciro", value: t.revenue, cls: "rev" },
    { label: "Ürün maliyeti", value: t.productCost, cls: "" },
    { label: "Kargo", value: t.shipping, cls: "" },
    { label: "Komisyon", value: t.fees, cls: "" },
    { label: "Reklam", value: t.adSpend, cls: "" },
    { label: "Net kâr", value: t.net, cls: "net" },
  ];
  const hasData = orders.length > 0 || adsByDay.size > 0;

  return (
    <div>
      <h1>Genel bakış</h1>
      <p className="kp-lead">Son 30 gün — teslim edilmemiş siparişlerin olduğu günler soluk (tahmini) çizilir.</p>

      {hasData ? (
        <div className="kp-headline">
          <div className={`kp-calc-hero${t.net < 0 ? " neg" : ""}`}>
            <span className="l">Son 30 günde cebinde kalan</span>
            <b className="v">{money(t.net)}</b>
            <span className="s">
              {t.orders} sipariş · {money(t.revenue)} ciro
            </span>
          </div>
          <div className="kp-calc-mini">
            <div>
              <span>Bugün</span>
              <b className={(today?.net ?? 0) < 0 ? "kp-neg" : undefined}>{money(today?.net ?? 0)}</b>
            </div>
            <div>
              <span>Son 7 gün</span>
              <b className={net7 < 0 ? "kp-neg" : undefined}>{money(net7)}</b>
            </div>
            <div>
              <span>30 gün sipariş</span>
              <b>{t.orders}</b>
            </div>
            <div>
              <span>Bekleyen kapıda onayı</span>
              <b>{pendingCod}</b>
            </div>
          </div>
        </div>
      ) : null}

      {hasData && (ordersMissingCost.size > 0 || adsByDay.size === 0) ? (
        <div className="kp-costbar warn kp-costbar-act">
          <div>
            <b>Buradaki kâr olduğundan büyük görünüyor.</b>
            <span>
              {ordersMissingCost.size > 0
                ? `${ordersMissingCost.size} siparişte alış fiyatı girilmemiş ürün var. `
                : ""}
              {adsByDay.size === 0 ? "Son 30 günde hiç reklam harcaması girilmemiş — genelde en büyük gider odur. " : ""}
              Eksikler girilene kadar bu sayı gerçeği göstermiyor.
            </span>
          </div>
          <a className="kp-btn" href={ordersMissingCost.size > 0 ? "/panel/urunler" : "/panel/reklam"}>
            {ordersMissingCost.size > 0 ? "Maliyetleri gir" : "Reklamı gir"}
          </a>
        </div>
      ) : null}

      {!hasData ? (
        <div className="kp-empty">
          <b>Hadi başlayalım</b>
          <span>
            Önce <a href="/panel/urunler" style={{ fontWeight: 600 }}>ürünlerini maliyetleriyle</a> ekle, sonra{" "}
            <a href="/panel/siparisler/yeni" style={{ fontWeight: 600 }}>ilk siparişini</a> gir ve{" "}
            <a href="/panel/reklam" style={{ fontWeight: 600 }}>reklam harcamanı</a> yaz — net kârın burada gün gün çizilecek.
          </span>
        </div>
      ) : (
        <>
          <div className="kp-panelbox">
            <h2>Günlük net kâr (son 14 gün)</h2>
            <div className="kp-bars">
              {bars.map((day) => {
                const width = (Math.abs(day.net) / barMax) * 100;
                return (
                  <div key={day.day} className="kp-bar-row">
                    <span className="kp-num" style={{ color: "#5d6476" }}>{dayLabel(day.day)}</span>
                    <span className="kp-bar-track">
                      <i className={`${day.net < 0 ? "neg" : ""} ${day.estimated ? "est" : ""}`} style={{ left: 0, width: `${Math.max(width, day.net === 0 ? 0 : 2)}%` }} />
                    </span>
                    <span className={`kp-num ${day.net < 0 ? "kp-neg" : "kp-pos"}`} style={{ textAlign: "right", fontWeight: 600 }}>
                      {money(day.net)}{day.estimated ? " ~" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="kp-panelbox">
            <h2>Param nereye gitti? (30 gün)</h2>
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
        </>
      )}
    </div>
  );
}
