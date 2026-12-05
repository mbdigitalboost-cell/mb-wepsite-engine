import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { orderProfit, type ProfitOrderInput } from "@/lib/profit/engine";
import { OrderRowForm } from "./order-row-form";

/**
 * [karpanel] Siparişler.
 *
 * Kullanıcı (2026-12-06): "şunların tasarım kötülüğüne bir bak ya".
 * Asıl sorun tasarımdan önceydi: bu sayfa sipariş başına NET KÂRI
 * göstermiyordu. Ürünün bütün vaadi o sayı; tutarı gösterip kârı
 * göstermemek müşteriyi kendi hesabını kafadan yapmaya bırakıyordu.
 *
 * Kâr ortak motordan (lib/profit, markasız) gelir — genel bakış sayfasıyla
 * AYNI hesap kullanılır ki iki ekran farklı rakam söylemesin.
 *
 * İki dürüstlük kuralı:
 * - Teslim edilmemiş sipariş kesinleşmemiştir: "~" ile işaretlenir.
 * - Ürün maliyeti girilmemişse o siparişin kârı OLDUĞUNDAN BÜYÜK görünür.
 *   Sessizce büyük bir kâr yazmaktansa satır "maliyet eksik" diye uyarır.
 */

const TL = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const money = (value: number) => `${value < 0 ? "−" : ""}${TL.format(Math.abs(Math.round(value)))} ₺`;
const STATUS_PILL: Record<string, string> = {
  Hazırlanıyor: "kp-st-h",
  Kargoda: "kp-st-k",
  Teslim: "kp-st-t",
  İade: "kp-st-i",
  İptal: "kp-st-x",
};
const dayLabel = (iso: string) => {
  const [, month, day] = iso.split("-");
  return `${Number(day)}.${Number(month)}`;
};

export default async function KarpanelOrdersPage() {
  const session = await loadKarpanelSession();
  const tenantId = session?.tenant?.id;
  if (!tenantId) return null;

  const kp = await createKarpanelDataClient();
  const { data: orders } = await kp
    .from("orders")
    .select(
      "id, order_no, ordered_at, channel, customer_name, city, total, status, cod, cod_confirmation, shipping_cost, payment_fee",
    )
    .eq("tenant_id", tenantId)
    .order("ordered_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = orders ?? [];
  // Kalem maliyetleri: hangi siparişte kaç kalem var ve kaçının maliyeti 0.
  const { data: items } = await kp
    .from("order_items")
    .select("order_id, qty, unit_cost")
    .eq("tenant_id", tenantId)
    .in("order_id", rows.length > 0 ? rows.map((order) => order.id) : ["00000000-0000-0000-0000-000000000000"]);

  const costByOrder = new Map<string, number>();
  const missingCostByOrder = new Map<string, number>();
  for (const item of items ?? []) {
    const cost = Number(item.unit_cost);
    costByOrder.set(item.order_id, (costByOrder.get(item.order_id) ?? 0) + Number(item.qty) * cost);
    if (!(cost > 0)) missingCostByOrder.set(item.order_id, (missingCostByOrder.get(item.order_id) ?? 0) + 1);
  }

  const enriched = rows.map((order) => {
    const input: ProfitOrderInput = {
      orderedAt: order.ordered_at,
      status: order.status,
      total: Number(order.total),
      shippingCost: Number(order.shipping_cost ?? 0),
      paymentFee: Number(order.payment_fee ?? 0),
      itemsCost: costByOrder.get(order.id) ?? 0,
    };
    return { order, profit: orderProfit(input), missingCost: missingCostByOrder.get(order.id) ?? 0 };
  });

  const counted = enriched.filter((row) => row.profit.counted);
  const totalRevenue = counted.reduce((sum, row) => sum + row.profit.revenue, 0);
  const totalNet = counted.reduce((sum, row) => sum + row.profit.net, 0);
  const missingCount = enriched.filter((row) => row.missingCost > 0 && row.profit.counted).length;

  return (
    <div>
      <div className="kp-pagehead">
        <div>
          <h1>Siparişler</h1>
          <p className="kp-lead">
            Her siparişin net kârı burada. Durumu değiştirdiğin an hesaba işler — İade çift kargo yazar, İptal hiç
            sayılmaz.
          </p>
        </div>
        <a className="kp-btn kp-pri" href="/panel/siparisler/yeni">
          + Yeni sipariş
        </a>
      </div>

      {rows.length > 0 ? (
        <div className="kp-kpis kp-kpis-3">
          <div className="kp-kpi">
            <div className="l">Sipariş</div>
            <div className="v">{counted.length}</div>
          </div>
          <div className="kp-kpi">
            <div className="l">Ciro</div>
            <div className="v">{money(totalRevenue)}</div>
          </div>
          <div className="kp-kpi">
            <div className="l">Net kâr</div>
            <div className={`v ${totalNet < 0 ? "kp-neg" : "kp-pos"}`}>{money(totalNet)}</div>
          </div>
        </div>
      ) : null}

      {missingCount > 0 ? (
        <div className="kp-costbar warn kp-costbar-act">
          <div>
            <b>
              {missingCount} siparişin kârı olduğundan büyük görünüyor.
            </b>
            <span>
              İçlerinde alış fiyatı girilmemiş ürün var; o ürünler bedavaya gelmiş gibi hesaplanıyor. Maliyetleri
              girdiğinde buradaki kâr gerçeğe oturur.
            </span>
          </div>
          <a className="kp-btn" href="/panel/urunler">
            Maliyetleri gir
          </a>
        </div>
      ) : null}

      <div className="kp-panelbox kp-tablebox">
        {rows.length === 0 ? (
          <div className="kp-boxempty">
            <b>Henüz sipariş yok.</b>
            <p>
              Mağazanı bağladıysan ilk sipariş geldiğinde buraya kendiliğinden düşer. Beklemek istemiyorsan elle de
              girebilirsin — 30 saniye sürer.
            </p>
            <div className="kp-empty-actions">
              <a className="kp-btn kp-pri" href="/panel/siparisler/yeni">
                İlk siparişini gir
              </a>
              <a className="kp-btn" href="/panel/baglantilar">
                Mağazanı bağla
              </a>
            </div>
          </div>
        ) : (
          <table className="kp-table kp-ordertable">
            <thead>
              <tr>
                <th>Sipariş</th>
                <th>Müşteri</th>
                <th>Kanal</th>
                <th className="r">Tutar</th>
                <th className="r">Net kâr</th>
                <th>Durum</th>
                <th>Güncelle</th>
              </tr>
            </thead>
            <tbody>
              {enriched.map(({ order, profit, missingCost }) => (
                <tr key={order.id} className={missingCost > 0 && profit.counted ? "kp-row-warn" : undefined}>
                  <td>
                    <b className="kp-num">#{order.order_no}</b>
                    <span className="kp-sub kp-num">{dayLabel(order.ordered_at)}</span>
                  </td>
                  <td>
                    {order.customer_name ? (
                      <>
                        <b>{order.customer_name}</b>
                        {order.city ? <span className="kp-sub">{order.city}</span> : null}
                      </>
                    ) : (
                      <span className="kp-sub">Ad girilmemiş</span>
                    )}
                  </td>
                  <td>{order.channel}</td>
                  <td className="kp-num r">{money(Number(order.total))}</td>
                  <td className="r">
                    {profit.counted ? (
                      <>
                        <b className={`kp-num ${profit.net < 0 ? "kp-neg" : "kp-pos"}`}>
                          {money(profit.net)}
                          {profit.estimated ? "~" : ""}
                        </b>
                        {missingCost > 0 ? (
                          <span className="kp-sub kp-warn">maliyet eksik</span>
                        ) : profit.estimated ? (
                          <span className="kp-sub">teslim bekliyor</span>
                        ) : null}
                      </>
                    ) : (
                      <span className="kp-sub">sayılmıyor</span>
                    )}
                  </td>
                  <td>
                    <span className={`kp-pill ${STATUS_PILL[order.status] ?? "kp-st-x"}`}>{order.status}</span>
                    {order.cod ? (
                      <span
                        className={`kp-pill ${
                          order.cod_confirmation === "Onaylandı"
                            ? "kp-st-t"
                            : order.cod_confirmation === "Ulaşılamadı"
                              ? "kp-st-i"
                              : "kp-st-h"
                        }`}
                      >
                        KÖ: {order.cod_confirmation}
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <OrderRowForm
                      orderId={order.id}
                      status={order.status}
                      codConfirmation={order.cod_confirmation}
                      cod={order.cod}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {rows.length > 0 ? (
        <p className="kp-foot">
          &quot;~&quot; işareti henüz teslim edilmemiş siparişi gösterir: iade gelirse o kâr yazılmaz.
        </p>
      ) : null}
    </div>
  );
}
