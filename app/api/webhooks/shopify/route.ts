import { NextResponse } from "next/server";
import { getCurrentSite } from "@/lib/sites/current";
import { applyShopifyWebhook, getShopifyHookConn, verifyShopifyHmac } from "@/lib/sites/karpanel/shopify";
import type { ShopifyOrderPayload } from "@/lib/sites/karpanel/shopify-map";

/**
 * [karpanel] Shopify sipariş webhook'u (orders/create + orders/updated,
 * iptal/gönderim olayları da aynı eşleme ile işlenir).
 * Yalnız saas sitesinde açıktır (route-policy API_ROUTE_OWNERS).
 * Basit akış: adres tenant'a özeldir (?hook=kd_…); o tenant'ın yapıştırdığı
 * İMZALAMA ANAHTARIYLA HMAC doğrulanır. İlk doğrulanmış webhook mağaza
 * domainini kaydeder ve bağlantıyı "Bağlı" yapar; sonrasında domain kilitli.
 * Shopify 5 sn içinde 200 ister; işleme hatasında bile 200 dönüp loglarız ki
 * Shopify webhook'u silmesin (401 yalnız imza/token hatasında).
 */

export async function POST(request: Request) {
  if (getCurrentSite().kind !== "saas") {
    return NextResponse.json({ error: "not here" }, { status: 404 });
  }
  const hookToken = new URL(request.url).searchParams.get("hook") ?? "";
  const shopDomain = (request.headers.get("x-shopify-shop-domain") ?? "").toLowerCase();
  const hmacHeader = request.headers.get("x-shopify-hmac-sha256") ?? "";
  const topic = request.headers.get("x-shopify-topic") ?? "";
  if (!hookToken || !shopDomain || !hmacHeader) return NextResponse.json({ error: "missing" }, { status: 401 });

  const conn = await getShopifyHookConn(hookToken);
  if (!conn) return NextResponse.json({ error: "unknown hook" }, { status: 401 });

  const rawBody = await request.text();
  if (!verifyShopifyHmac(conn.secret, rawBody, hmacHeader)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  if (topic.startsWith("orders/")) {
    try {
      const payload = JSON.parse(rawBody) as ShopifyOrderPayload;
      const result = await applyShopifyWebhook(conn, shopDomain, payload);
      if (result !== "ok") console.warn("[karpanel-shopify-webhook]", result, shopDomain);
    } catch (error) {
      console.error("[karpanel-shopify-webhook]", shopDomain, topic, error);
    }
  }
  return NextResponse.json({ ok: true });
}
