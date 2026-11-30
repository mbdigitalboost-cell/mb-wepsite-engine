import { NextResponse } from "next/server";
import { getCurrentSite } from "@/lib/sites/current";
import { applyShopifyWebhook, getShopifyConnectionSecret, verifyShopifyHmac } from "@/lib/sites/karpanel/shopify";
import type { ShopifyOrderPayload } from "@/lib/sites/karpanel/shopify-map";

/**
 * [karpanel] Shopify sipariş webhook'u (orders/create + orders/updated).
 * Yalnız saas sitesinde açıktır (route-policy API_ROUTE_OWNERS).
 * Güvenlik: mağaza X-Shopify-Shop-Domain'den bulunur; o mağazanın KAYITLI
 * webhook_secret'ıyla HMAC doğrulanır. Domain tek tenant'a kilitli olduğu
 * için imza doğru olsa bile başka tenant'a yazmak imkânsız (plan kuralı).
 * Shopify 5 sn içinde 200 ister; hatada bile 200 dönüp loglarız ki Shopify
 * webhook'u silmesin (401 yalnız imza hatasında).
 */

export async function POST(request: Request) {
  if (getCurrentSite().kind !== "saas") {
    return NextResponse.json({ error: "not here" }, { status: 404 });
  }
  const shopDomain = (request.headers.get("x-shopify-shop-domain") ?? "").toLowerCase();
  const hmacHeader = request.headers.get("x-shopify-hmac-sha256") ?? "";
  const topic = request.headers.get("x-shopify-topic") ?? "";
  if (!shopDomain || !hmacHeader) return NextResponse.json({ error: "missing headers" }, { status: 401 });

  const rawBody = await request.text();
  const secret = await getShopifyConnectionSecret(shopDomain);
  if (!secret || !verifyShopifyHmac(secret, rawBody, hmacHeader)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  if (topic === "orders/create" || topic === "orders/updated") {
    try {
      const payload = JSON.parse(rawBody) as ShopifyOrderPayload;
      await applyShopifyWebhook(shopDomain, payload);
    } catch (error) {
      console.error("[karpanel-shopify-webhook]", shopDomain, topic, error);
    }
  }
  return NextResponse.json({ ok: true });
}
