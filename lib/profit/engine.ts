/**
 * [shared] KÂR MOTORU — markasız, saf TypeScript (import yok, IO yok).
 *
 * Çok kiracılı kâr takip uygulamasının hesap çekirdeği; prototipin
 * pl()/summary() mantığından türetildi (docs altındaki tek dosya prototip).
 * Ortak motor kuralı gereği hiçbir sitenin adı/domaini burada GEÇMEZ; şema
 * ve veri çağıranın işidir, buraya yalnız sayılar girer.
 *
 * Durum anlamları (v1):
 *  - "İptal": hiç sayılmaz (ciro da maliyet de 0).
 *  - "İade": ciro 0; ürün maliyeti stoka döner (0 sayılır); kargo İKİ KEZ
 *    yazılır (gidiş + dönüş) — kapıda ödeme iadesinin gerçek acısı budur.
 *  - Diğer durumlar ciroya sayılır; "Teslim" olmayanlar TAHMİNİ işaretlenir
 *    (gün özetinde estimated=true → arayüz soluk çizer).
 * Reklam harcaması sipariş bazlı değil GÜN bazlı düşülür.
 */

export interface ProfitOrderInput {
  /** ISO gün (YYYY-MM-DD). */
  orderedAt: string;
  status: string;
  /** Satış toplamı (kalemlerden bağımsız, siparişin tahsil edilen tutarı). */
  total: number;
  shippingCost: number;
  /** Kapıda ödeme/sanal pos komisyonu vb. */
  paymentFee: number;
  /** Kalem maliyetleri toplamı (adet × birim maliyet; paketleme dahil edilmiş hali). */
  itemsCost: number;
}

export interface OrderProfit {
  counted: boolean;
  estimated: boolean;
  revenue: number;
  productCost: number;
  shipping: number;
  fees: number;
  net: number;
}

export const CANCELLED_STATUS = "İptal";
export const RETURNED_STATUS = "İade";
export const DELIVERED_STATUS = "Teslim";

export function orderProfit(order: ProfitOrderInput): OrderProfit {
  if (order.status === CANCELLED_STATUS) {
    return { counted: false, estimated: false, revenue: 0, productCost: 0, shipping: 0, fees: 0, net: 0 };
  }
  if (order.status === RETURNED_STATUS) {
    const shipping = order.shippingCost * 2;
    return { counted: true, estimated: false, revenue: 0, productCost: 0, shipping, fees: 0, net: -shipping };
  }
  const net = order.total - order.itemsCost - order.shippingCost - order.paymentFee;
  return {
    counted: true,
    estimated: order.status !== DELIVERED_STATUS,
    revenue: order.total,
    productCost: order.itemsCost,
    shipping: order.shippingCost,
    fees: order.paymentFee,
    net,
  };
}

export interface DayProfit {
  day: string;
  orders: number;
  revenue: number;
  productCost: number;
  shipping: number;
  fees: number;
  adSpend: number;
  net: number;
  /** Günün siparişlerinden en az biri teslim edilmemişse true (soluk çizilir). */
  estimated: boolean;
}

export interface ProfitSummary {
  days: DayProfit[];
  totals: Omit<DayProfit, "day" | "estimated">;
}

/** Gün listesi: start..end (dahil), eksik günler sıfırla doldurulur. */
export function summarize(
  orders: readonly ProfitOrderInput[],
  adSpendByDay: ReadonlyMap<string, number>,
  startDay: string,
  endDay: string,
): ProfitSummary {
  const byDay = new Map<string, DayProfit>();
  const start = new Date(`${startDay}T00:00:00Z`);
  const end = new Date(`${endDay}T00:00:00Z`);
  for (let at = new Date(start); at <= end; at = new Date(at.getTime() + 864e5)) {
    const day = at.toISOString().slice(0, 10);
    byDay.set(day, {
      day,
      orders: 0,
      revenue: 0,
      productCost: 0,
      shipping: 0,
      fees: 0,
      adSpend: adSpendByDay.get(day) ?? 0,
      net: -(adSpendByDay.get(day) ?? 0),
      estimated: false,
    });
  }

  for (const order of orders) {
    const bucket = byDay.get(order.orderedAt);
    if (!bucket) continue;
    const profit = orderProfit(order);
    if (!profit.counted) continue;
    bucket.orders += 1;
    bucket.revenue += profit.revenue;
    bucket.productCost += profit.productCost;
    bucket.shipping += profit.shipping;
    bucket.fees += profit.fees;
    bucket.net += profit.net;
    if (profit.estimated) bucket.estimated = true;
  }

  const days = [...byDay.values()];
  const totals = days.reduce(
    (sum, dayRow) => ({
      orders: sum.orders + dayRow.orders,
      revenue: sum.revenue + dayRow.revenue,
      productCost: sum.productCost + dayRow.productCost,
      shipping: sum.shipping + dayRow.shipping,
      fees: sum.fees + dayRow.fees,
      adSpend: sum.adSpend + dayRow.adSpend,
      net: sum.net + dayRow.net,
    }),
    { orders: 0, revenue: 0, productCost: 0, shipping: 0, fees: 0, adSpend: 0, net: 0 },
  );
  return { days, totals };
}
