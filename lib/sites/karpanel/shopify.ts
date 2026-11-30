import "server-only";

import { createClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { publicEnv, serverEnv } from "@/lib/config/env";
import { KARDAYIM_ORIGIN } from "./email";
import { allowStatusUpdate, mapShopifyOrder, type MappedOrder, type ProductRef, type ShopifyOrderPayload } from "./shopify-map";

/**
 * [karpanel] Shopify bağlantısı (Faz 6) — belgeli service-role istisnası.
 * Neden service role: access_token/webhook_secret müşteriye bile geri
 * OKUTULMAZ (connections tablosunda policy yok). Bütün sorgular yine de
 * AÇIK tenant_id/shop_domain filtresi taşır (izolasyon kural 6).
 * Plan kuralları: bir abonelik = bir mağaza; bağlantı ayda en çok 1 kez
 * DEĞİŞTİRİLEBİLİR (ilk kurulum sayılmaz; sayaç conn_changes); webhook
 * mağaza domainine kilitlidir — başka mağazanın isteği imzası doğru olsa
 * bile kendi tenant'ı dışında hiçbir yere yazamaz.
 */

const API_VERSION = "2025-01";
const WEBHOOK_ADDRESS = `${KARDAYIM_ORIGIN}/api/webhooks/shopify`;
const WEBHOOK_TOPICS = ["orders/create", "orders/updated"] as const;
const BACKFILL_PAGES = 4; // 4 × 250 = en çok 1000 eski sipariş

function service() {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) throw new Error("[karpanel-shopify] Supabase env eksik.");
  return createClient(publicEnv.supabaseUrl, key, {
    db: { schema: "karpanel" },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function normalizeShopDomain(raw: string): string | null {
  let domain = raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (domain && !domain.includes(".") ) domain = `${domain}.myshopify.com`;
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain) ? domain : null;
}

async function shopifyFetch(shopDomain: string, accessToken: string, path: string, init?: RequestInit) {
  return fetch(`https://${shopDomain}/admin/api/${API_VERSION}/${path}`, {
    ...init,
    headers: {
      "X-Shopify-Access-Token": accessToken,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
}

async function loadProductIndex(tenantId: string): Promise<ProductRef[]> {
  const kp = service();
  const { data } = await kp.from("products").select("id, name, sku, unit_cost, packaging_cost").eq("tenant_id", tenantId);
  return (data ?? []).map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    unitCost: Number(product.unit_cost) + Number(product.packaging_cost),
  }));
}

export interface ShopifyStatus {
  connected: boolean;
  shopDomain: string | null;
  status: string | null;
  lastSyncAt: string | null;
  changeUsedThisMonth: boolean;
}

export async function getShopifyStatus(tenantId: string): Promise<ShopifyStatus> {
  const kp = service();
  const month = new Date().toISOString().slice(0, 7);
  const [connResult, changeResult] = await Promise.all([
    kp.from("connections").select("shop_domain, status, last_sync_at").eq("tenant_id", tenantId).eq("provider", "shopify").maybeSingle(),
    kp.from("conn_changes").select("cnt").eq("tenant_id", tenantId).eq("month", month).maybeSingle(),
  ]);
  return {
    connected: Boolean(connResult.data),
    shopDomain: connResult.data?.shop_domain ?? null,
    status: connResult.data?.status ?? null,
    lastSyncAt: connResult.data?.last_sync_at ?? null,
    changeUsedThisMonth: (changeResult.data?.cnt ?? 0) >= 1,
  };
}

/** Bağla (ya da değiştir): doğrula → webhook kur → kaydet. Hata metni döner, yoksa null. */
export async function connectShopify(
  tenantId: string,
  input: { shopDomain: string; accessToken: string; webhookSecret: string },
): Promise<string | null> {
  const shopDomain = normalizeShopDomain(input.shopDomain);
  if (!shopDomain) return "Mağaza adresi xxx.myshopify.com biçiminde olmalı.";
  const accessToken = input.accessToken.trim();
  const webhookSecret = input.webhookSecret.trim();
  if (!accessToken.startsWith("shpat_")) return "Admin API erişim belirteci shpat_ ile başlar — Shopify'da uygulamandan kopyala.";
  if (webhookSecret.length < 10) return "API gizli anahtarını (API secret key) gir — webhook imzası için gerekli.";

  const kp = service();
  const { data: existing } = await kp
    .from("connections")
    .select("id, shop_domain")
    .eq("tenant_id", tenantId)
    .eq("provider", "shopify")
    .maybeSingle();

  // Ayda 1 değişiklik kuralı: yalnız MAĞAZA DEĞİŞİYORSA sayılır (ilk kurulum
  // ve aynı mağazada anahtar tazeleme bedava).
  const month = new Date().toISOString().slice(0, 7);
  const isDomainChange = Boolean(existing && existing.shop_domain !== shopDomain);
  if (isDomainChange) {
    const { data: change } = await kp.from("conn_changes").select("cnt").eq("tenant_id", tenantId).eq("month", month).maybeSingle();
    if ((change?.cnt ?? 0) >= 1) {
      return "Mağaza bağlantısı ayda en çok 1 kez değiştirilebilir. Destek için Talepler'den yaz.";
    }
  }

  // Mağaza + belirteç gerçekten çalışıyor mu?
  let shopName = "";
  try {
    const response = await shopifyFetch(shopDomain, accessToken, "shop.json");
    if (response.status === 401 || response.status === 403) return "Shopify belirteci reddetti — Admin API erişim belirtecini ve izinleri (read_orders) kontrol et.";
    if (!response.ok) return `Shopify'a ulaşılamadı (${response.status}). Mağaza adresini kontrol et.`;
    const body = (await response.json()) as { shop?: { name?: string } };
    shopName = body.shop?.name ?? "";
  } catch {
    return "Shopify'a bağlanılamadı — adresi kontrol edip tekrar dene.";
  }

  // Webhook'ları kur (varsa dokunma).
  try {
    const listResponse = await shopifyFetch(shopDomain, accessToken, "webhooks.json?limit=100");
    const list = listResponse.ok ? ((await listResponse.json()) as { webhooks?: { topic: string; address: string }[] }).webhooks ?? [] : [];
    for (const topic of WEBHOOK_TOPICS) {
      const already = list.some((hook) => hook.topic === topic && hook.address === WEBHOOK_ADDRESS);
      if (already) continue;
      const createResponse = await shopifyFetch(shopDomain, accessToken, "webhooks.json", {
        method: "POST",
        body: JSON.stringify({ webhook: { topic, address: WEBHOOK_ADDRESS, format: "json" } }),
      });
      if (!createResponse.ok) {
        return `Webhook kurulamadı (${topic}): uygulamada write yetkisi olmayabilir. Shopify uygulaman için read_orders yeterli değil; webhook'u Shopify'ın izin verdiği bir belirteçle kurmak gerekir (${createResponse.status}).`;
      }
    }
  } catch {
    return "Webhook kurulurken Shopify'a ulaşılamadı — tekrar dene.";
  }

  const row = {
    tenant_id: tenantId,
    provider: "shopify",
    shop_domain: shopDomain,
    access_token: accessToken,
    webhook_secret: webhookSecret,
    status: "active",
    updated_at: new Date().toISOString(),
  };
  const { error } = await kp.from("connections").upsert(row, { onConflict: "tenant_id,provider" });
  if (error) {
    return /unique|duplicate/i.test(error.message)
      ? "Bu mağaza başka bir Kârdayım hesabına bağlı. Destek için Talepler'den yaz."
      : error.message;
  }
  if (isDomainChange) {
    const { data: change } = await kp.from("conn_changes").select("cnt").eq("tenant_id", tenantId).eq("month", month).maybeSingle();
    await kp.from("conn_changes").upsert({ tenant_id: tenantId, month, cnt: (change?.cnt ?? 0) + 1 });
  }
  console.log(`[karpanel-shopify] bağlandı tenant=${tenantId} shop=${shopDomain} (${shopName})`);
  return null;
}

async function insertMappedOrder(tenantId: string, mapped: MappedOrder): Promise<"inserted" | "skipped" | "failed"> {
  const kp = service();
  const { data: order, error: orderError } = await kp
    .from("orders")
    .insert({
      tenant_id: tenantId,
      order_no: mapped.orderNo,
      channel: "Shopify",
      customer_name: mapped.customerName,
      phone: mapped.phone,
      city: mapped.city,
      status: mapped.status,
      cod: mapped.cod,
      total: mapped.total,
      shipping_cost: mapped.shippingCost,
      payment_fee: 0,
      ordered_at: mapped.orderedAt,
      tracking_no: mapped.trackingNo,
    })
    .select("id")
    .single();
  if (orderError || !order) return /unique|duplicate/i.test(orderError?.message ?? "") ? "skipped" : "failed";
  if (mapped.items.length > 0) {
    const { error: itemError } = await kp.from("order_items").insert(
      mapped.items.map((item) => ({
        tenant_id: tenantId,
        order_id: order.id,
        product_id: item.productId,
        name: item.name,
        qty: item.qty,
        unit_price: item.unitPrice,
        unit_cost: item.unitCost,
      })),
    );
    if (itemError) {
      await kp.from("orders").delete().eq("id", order.id).eq("tenant_id", tenantId);
      return "failed";
    }
  }
  return "inserted";
}

/** Eski siparişleri çek (en yeni ~1000). Dönen: özet metni ya da hata. */
export async function backfillShopifyOrders(tenantId: string): Promise<{ error: string | null; inserted: number; skipped: number }> {
  const kp = service();
  const { data: conn } = await kp
    .from("connections")
    .select("shop_domain, access_token, status")
    .eq("tenant_id", tenantId)
    .eq("provider", "shopify")
    .maybeSingle();
  if (!conn || conn.status !== "active") return { error: "Önce mağazanı bağla.", inserted: 0, skipped: 0 };

  const products = await loadProductIndex(tenantId);
  let inserted = 0;
  let skipped = 0;
  let path: string | null = `orders.json?status=any&limit=250&order=created_at+desc`;
  try {
    for (let page = 0; page < BACKFILL_PAGES && path; page += 1) {
      const response = await shopifyFetch(conn.shop_domain, conn.access_token, path);
      if (!response.ok) return { error: `Shopify sipariş listesi alınamadı (${response.status}).`, inserted, skipped };
      const body = (await response.json()) as { orders?: ShopifyOrderPayload[] };
      for (const payload of body.orders ?? []) {
        const mapped = mapShopifyOrder(payload, products);
        if (!mapped) continue;
        const result = await insertMappedOrder(tenantId, mapped);
        if (result === "inserted") inserted += 1;
        else skipped += 1;
      }
      // Sayfalama: Link başlığındaki rel="next".
      const link = response.headers.get("link") ?? "";
      const next = link.match(/<[^>]*[?&](page_info=[^&>]+)[^>]*>;\s*rel="next"/);
      path = next ? `orders.json?limit=250&${next[1]}` : null;
    }
  } catch {
    return { error: "Shopify'a ulaşılamadı — tekrar dene.", inserted, skipped };
  }
  await kp.from("connections").update({ last_sync_at: new Date().toISOString() }).eq("tenant_id", tenantId).eq("provider", "shopify");
  return { error: null, inserted, skipped };
}

export function verifyShopifyHmac(secret: string, rawBody: string, hmacHeader: string): boolean {
  const digest = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  const a = Buffer.from(digest);
  const b = Buffer.from(hmacHeader);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Webhook işleme: domain → tenant kilidi + imza doğrulama ÇAĞIRANDA yapılmış olmalı. */
export async function applyShopifyWebhook(shopDomain: string, payload: ShopifyOrderPayload): Promise<void> {
  const kp = service();
  const { data: conn } = await kp
    .from("connections")
    .select("tenant_id, status")
    .eq("shop_domain", shopDomain)
    .eq("provider", "shopify")
    .maybeSingle();
  if (!conn || conn.status !== "active") return;
  const tenantId = conn.tenant_id;

  const products = await loadProductIndex(tenantId);
  const mapped = mapShopifyOrder(payload, products);
  if (!mapped) return;

  const { data: existing } = await kp
    .from("orders")
    .select("id, status, tracking_no")
    .eq("tenant_id", tenantId)
    .eq("order_no", mapped.orderNo)
    .maybeSingle();

  if (!existing) {
    await insertMappedOrder(tenantId, mapped);
    return;
  }
  const update: Record<string, unknown> = {};
  if (mapped.trackingNo && !existing.tracking_no) update.tracking_no = mapped.trackingNo;
  if (allowStatusUpdate(existing.status, mapped.status)) {
    update.status = mapped.status;
    update.total = mapped.total;
    update.shipping_cost = mapped.shippingCost;
    update.delivered_at = null;
  }
  if (Object.keys(update).length === 0) return;
  await kp.from("orders").update(update).eq("id", existing.id).eq("tenant_id", tenantId);
}

export async function getShopifyConnectionSecret(shopDomain: string): Promise<string | null> {
  const kp = service();
  const { data } = await kp
    .from("connections")
    .select("webhook_secret, status")
    .eq("shop_domain", shopDomain)
    .eq("provider", "shopify")
    .maybeSingle();
  return data && data.status === "active" ? data.webhook_secret : null;
}
