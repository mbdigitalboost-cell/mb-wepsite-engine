/**
 * [karpanel] Shopify sipariş → Kârdayım sipariş eşlemesi (SAF — test edilir).
 * Kurallar:
 *  - cancelled_at dolu → İptal; financial_status refunded → İade;
 *    fulfillment_status fulfilled → Kargoda; kalanı → Hazırlanıyor.
 *    (Teslim Shopify'dan GÜVENİLİR gelmez; kapıda ödemede teslim onayı
 *    panelde elle verilir — kâr motoru kuralı bozulmasın.)
 *  - Webhook güncellemesi elle verilmiş "Teslim"i ASLA geri almaz; yalnız
 *    İptal/İade her durumda işler (allowStatusUpdate ile karar verilir).
 *  - Kapıda ödeme: ödeme ağ geçidi adında cod/cash/kapıda/manual geçiyorsa
 *    true (EasySell ve benzeri COD uygulamaları "manual" görünür).
 *  - Kalem maliyeti: SKU, olmazsa ürün adı eşleşirse ürün kartından; hiç
 *    eşleşmezse 0 yazılır (panelde ürünü ekleyince sonraki siparişler doğru).
 */

export interface ShopifyAddress {
  name?: string | null;
  phone?: string | null;
  city?: string | null;
  province?: string | null;
}

export interface ShopifyLineItem {
  sku?: string | null;
  title?: string | null;
  name?: string | null;
  quantity?: number;
  price?: string | number | null;
}

export interface ShopifyOrderPayload {
  id?: number | string | null;
  name?: string | null;
  order_number?: number | null;
  created_at?: string | null;
  cancelled_at?: string | null;
  financial_status?: string | null;
  fulfillment_status?: string | null;
  total_price?: string | number | null;
  total_shipping_price_set?: { shop_money?: { amount?: string | number | null } | null } | null;
  payment_gateway_names?: string[] | null;
  customer?: { first_name?: string | null; last_name?: string | null; phone?: string | null } | null;
  shipping_address?: ShopifyAddress | null;
  billing_address?: ShopifyAddress | null;
  line_items?: ShopifyLineItem[] | null;
  fulfillments?: { tracking_number?: string | null }[] | null;
}

export interface ProductRef {
  id: string;
  name: string;
  sku: string | null;
  /** birim + paketleme maliyeti */
  unitCost: number;
}

export interface MappedOrder {
  orderNo: string;
  orderedAt: string;
  status: "Hazırlanıyor" | "Kargoda" | "Teslim" | "İade" | "İptal";
  cod: boolean;
  customerName: string | null;
  phone: string | null;
  city: string | null;
  total: number;
  shippingCost: number;
  /** Kargo takip no (fulfillment'tan) — Basit Kargo eşlemesi bunu kullanır. */
  trackingNo: string | null;
  items: { productId: string | null; name: string; qty: number; unitPrice: number; unitCost: number }[];
}

const toNumber = (value: string | number | null | undefined): number => {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(num) ? num : 0;
};

export function mapShopifyStatus(payload: ShopifyOrderPayload): MappedOrder["status"] {
  if (payload.cancelled_at) return "İptal";
  if ((payload.financial_status ?? "").toLowerCase() === "refunded") return "İade";
  if ((payload.fulfillment_status ?? "").toLowerCase() === "fulfilled") return "Kargoda";
  return "Hazırlanıyor";
}

export function isCodOrder(payload: ShopifyOrderPayload): boolean {
  const gateways = (payload.payment_gateway_names ?? []).join(" ").toLocaleLowerCase("tr");
  return /cod|cash|kapıda|kapida|manual/.test(gateways);
}

/** Elle "Teslim" yapılmış sipariş webhook'la geri alınmaz; İptal/İade hep işler. */
export function allowStatusUpdate(existing: string, incoming: MappedOrder["status"]): boolean {
  if (incoming === "İptal" || incoming === "İade") return existing !== incoming;
  if (existing === "Teslim" || existing === "İade" || existing === "İptal") return false;
  return existing !== incoming;
}

export function mapShopifyOrder(payload: ShopifyOrderPayload, products: ProductRef[]): MappedOrder | null {
  const orderNo = (payload.name ?? (payload.order_number != null ? `#${payload.order_number}` : "")).trim();
  if (!orderNo) return null;

  const bySku = new Map<string, ProductRef>();
  const byName = new Map<string, ProductRef>();
  for (const product of products) {
    if (product.sku) bySku.set(product.sku.toLocaleLowerCase("tr").trim(), product);
    byName.set(product.name.toLocaleLowerCase("tr").trim(), product);
  }

  const items = (payload.line_items ?? []).map((line) => {
    const title = (line.title ?? line.name ?? "Ürün").trim();
    const skuKey = (line.sku ?? "").toLocaleLowerCase("tr").trim();
    const match = (skuKey ? bySku.get(skuKey) : undefined) ?? byName.get(title.toLocaleLowerCase("tr"));
    return {
      productId: match?.id ?? null,
      name: match?.name ?? title,
      qty: Math.max(1, Math.trunc(line.quantity ?? 1)),
      unitPrice: toNumber(line.price),
      unitCost: match?.unitCost ?? 0,
    };
  });

  const address = payload.shipping_address ?? payload.billing_address ?? null;
  const customerName =
    address?.name?.trim() ||
    [payload.customer?.first_name, payload.customer?.last_name].filter(Boolean).join(" ").trim() ||
    null;

  return {
    orderNo,
    orderedAt: (payload.created_at ?? new Date().toISOString()).slice(0, 10),
    status: mapShopifyStatus(payload),
    cod: isCodOrder(payload),
    customerName,
    phone: address?.phone?.trim() || payload.customer?.phone?.trim() || null,
    city: address?.city?.trim() || address?.province?.trim() || null,
    total: toNumber(payload.total_price),
    shippingCost: toNumber(payload.total_shipping_price_set?.shop_money?.amount),
    trackingNo: (payload.fulfillments ?? []).map((f) => f.tracking_number?.trim()).find(Boolean) ?? null,
    items,
  };
}
