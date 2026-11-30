import "server-only";

import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { publicEnv, serverEnv } from "@/lib/config/env";
import { KARDAYIM_ORIGIN } from "./email";
import { allowKargoTransition, mapKargoStatus, orderNoCandidates } from "./kargo-map";

/**
 * [karpanel] Basit Kargo bağlantısı — belgeli service-role istisnası.
 * API anahtarı GEREKMEZ: Basit Kargo "Durum Değişikliği" webhook'u iter.
 * Müşteriye tenant'a özel gizli URL üretiriz; müşteri Basit Kargo panelinde
 * (Ayarlar → Webhook) bu adresi tanımlar. Secret URL'de taşınır (Basit
 * Kargo HMAC başlığı sunmaz — motordaki Taktikalp entegrasyonuyla aynı
 * yöntem). Secret eşleşmezse 401; eşleşse bile yazım o tenant'ın
 * siparişleriyle sınırlı. Teslim → kapıda tahsilat kesinleşir, İade →
 * çift kargo cezası motorda kendiliğinden işler.
 */

function service() {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) throw new Error("[karpanel-kargo] Supabase env eksik.");
  return createClient(publicEnv.supabaseUrl, key, {
    db: { schema: "karpanel" },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export interface KargoStatus {
  connected: boolean;
  webhookUrl: string | null;
  lastEventAt: string | null;
}

export async function getKargoStatus(tenantId: string): Promise<KargoStatus> {
  const kp = service();
  const { data } = await kp
    .from("connections")
    .select("webhook_secret, status, last_sync_at")
    .eq("tenant_id", tenantId)
    .eq("provider", "basitkargo")
    .maybeSingle();
  return {
    connected: Boolean(data && data.status === "active"),
    webhookUrl: data?.webhook_secret ? `${KARDAYIM_ORIGIN}/api/webhooks/kargo?secret=${data.webhook_secret}` : null,
    lastEventAt: data?.last_sync_at ?? null,
  };
}

/** Webhook adresini üret (varsa aynısını döndürür — secret değişmez). */
export async function enableBasitKargo(tenantId: string): Promise<{ url: string } | { error: string }> {
  const kp = service();
  const existing = await getKargoStatus(tenantId);
  if (existing.webhookUrl) return { url: existing.webhookUrl };
  const secret = randomBytes(24).toString("hex");
  const { error } = await kp.from("connections").upsert(
    {
      tenant_id: tenantId,
      provider: "basitkargo",
      webhook_secret: secret,
      status: "active",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id,provider" },
  );
  if (error) return { error: error.message };
  return { url: `${KARDAYIM_ORIGIN}/api/webhooks/kargo?secret=${secret}` };
}

export interface KargoWebhookPayload {
  orderNumber?: unknown;
  barcode?: unknown;
  status?: unknown;
}

/** Secret → tenant; sipariş barkod ya da sipariş no ile eşlenir ve durum işlenir. */
export async function applyKargoWebhook(secret: string, payload: KargoWebhookPayload): Promise<"ok" | "unauthorized" | "ignored"> {
  if (!/^[0-9a-f]{16,64}$/.test(secret)) return "unauthorized";
  const kp = service();
  const { data: conn } = await kp
    .from("connections")
    .select("tenant_id, status")
    .eq("provider", "basitkargo")
    .eq("webhook_secret", secret)
    .maybeSingle();
  if (!conn || conn.status !== "active") return "unauthorized";
  const tenantId = conn.tenant_id;

  const statusRaw = typeof payload.status === "string" ? payload.status : "";
  const barcode = typeof payload.barcode === "string" ? payload.barcode.trim() : "";
  const orderNumber = typeof payload.orderNumber === "string" || typeof payload.orderNumber === "number" ? String(payload.orderNumber) : null;
  const target = mapKargoStatus(statusRaw);

  // Her olayda "canlı" bilgisini güncelle (bağlantı testi için de kullanışlı).
  await kp.from("connections").update({ last_sync_at: new Date().toISOString() }).eq("tenant_id", tenantId).eq("provider", "basitkargo");
  if (!target) return "ignored";

  // Siparişi bul: önce barkod (tracking_no), sonra sipariş no adayları.
  let order: { id: string; status: string; tracking_no: string | null } | null = null;
  if (barcode) {
    const { data } = await kp
      .from("orders")
      .select("id, status, tracking_no")
      .eq("tenant_id", tenantId)
      .eq("tracking_no", barcode)
      .maybeSingle();
    order = data ?? null;
  }
  if (!order) {
    const candidates = orderNoCandidates(orderNumber);
    if (candidates.length > 0) {
      const { data } = await kp
        .from("orders")
        .select("id, status, tracking_no")
        .eq("tenant_id", tenantId)
        .in("order_no", candidates)
        .limit(1)
        .maybeSingle();
      order = data ?? null;
    }
  }
  if (!order) return "ignored";

  const update: Record<string, unknown> = {};
  if (barcode && !order.tracking_no) update.tracking_no = barcode;
  if (allowKargoTransition(order.status, target)) {
    update.status = target;
    if (target === "Teslim") {
      update.delivered_at = new Date().toISOString().slice(0, 10);
      update.cod_confirmation = "Onaylandı";
    }
    if (target === "İade") update.delivered_at = null;
  }
  if (Object.keys(update).length === 0) return "ignored";
  await kp.from("orders").update(update).eq("id", order.id).eq("tenant_id", tenantId);
  return "ok";
}
