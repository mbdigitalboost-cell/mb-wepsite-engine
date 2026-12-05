import "server-only";

import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/config/env";
import { KARDAYIM_ORIGIN, sendKardayimEmail } from "./email";

/** Meta cevap vermezse sunucu eylemi sonsuza kadar beklemesin (2026-12-05). */
const META_TIMEOUT_MS = 15_000;

/**
 * [karpanel] Meta reklam bağlantısı — belgeli service-role istisnası.
 * Plan kararı: OAuth/uygulama onayı YOK; müşteri 60 günlük erişim
 * belirtecini + reklam hesabı kimliğini girer. Günlük cron son 3 günün
 * harcamasını çekip ad_spend'e (source: Meta) yazar — Reklam ekranına elle
 * girilenle aynı tabloya, aynı upsert kuralıyla. Belirteç bitmeden ~7 gün
 * önce sahibine yenileme maili gider (sent_notices: meta_token).
 * SADECE OKUR: reklam hesaplarında hiçbir şey oluşturulmaz/değiştirilmez.
 */

const GRAPH = "https://graph.facebook.com/v23.0";
const TOKEN_LIFETIME_DAYS = 60;
const WARN_BEFORE_DAYS = 7;

function service(schema?: "karpanel") {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) throw new Error("[karpanel-meta] Supabase env eksik.");
  return createClient(publicEnv.supabaseUrl, key, {
    ...(schema ? { db: { schema } } : {}),
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function normalizeAdAccountId(raw: string): string | null {
  const digits = raw.trim().replace(/^act_/i, "").replace(/\D/g, "");
  return digits.length >= 6 ? digits : null;
}

export interface MetaStatus {
  connected: boolean;
  adAccountId: string | null;
  accountName: string | null;
  expiresHint: string | null;
  lastSyncAt: string | null;
}

export async function getMetaStatus(tenantId: string): Promise<MetaStatus> {
  const kp = service("karpanel");
  const { data } = await kp
    .from("connections")
    .select("status, last_sync_at, config")
    .eq("tenant_id", tenantId)
    .eq("provider", "meta")
    .maybeSingle();
  const config = (data?.config ?? {}) as { ad_account_id?: string; account_name?: string; expires_hint?: string };
  return {
    connected: Boolean(data && data.status === "active"),
    adAccountId: config.ad_account_id ?? null,
    accountName: config.account_name ?? null,
    expiresHint: config.expires_hint ?? null,
    lastSyncAt: data?.last_sync_at ?? null,
  };
}

/** Bağla: belirteci hesap üzerinde doğrula, kaydet, dünün harcamasını hemen çek. */
export async function connectMeta(
  tenantId: string,
  input: { accessToken: string; adAccountId: string },
): Promise<string | null> {
  const adAccountId = normalizeAdAccountId(input.adAccountId);
  if (!adAccountId) return "Reklam hesabı kimliğini gir (act_ ile başlayan ya da sadece rakamlar).";
  const accessToken = input.accessToken.trim();
  if (accessToken.length < 30) return "Erişim belirtecini gir (Meta'dan aldığın uzun anahtar).";

  let accountName = "";
  try {
    const response = await fetch(
      `${GRAPH}/act_${adAccountId}?fields=name,account_status,currency&access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(META_TIMEOUT_MS) },
    );
    const body = (await response.json()) as { name?: string; error?: { message?: string } };
    if (!response.ok || body.error) {
      return `Meta belirteci bu hesapta çalışmadı: ${body.error?.message ?? response.status}. Belirteci ve hesap kimliğini kontrol et.`;
    }
    accountName = body.name ?? "";
  } catch {
    return "Meta'ya ulaşılamadı — tekrar dene.";
  }

  const kp = service("karpanel");
  const { error } = await kp.from("connections").upsert(
    {
      tenant_id: tenantId,
      provider: "meta",
      access_token: accessToken,
      status: "active",
      updated_at: new Date().toISOString(),
      config: {
        ad_account_id: adAccountId,
        account_name: accountName,
        expires_hint: new Date(Date.now() + TOKEN_LIFETIME_DAYS * 864e5).toISOString().slice(0, 10),
      },
    },
    { onConflict: "tenant_id,provider" },
  );
  if (error) return error.message;

  await pullMetaSpendForTenant(tenantId).catch((pullError) => {
    console.error("[karpanel-meta] ilk çekim:", pullError);
  });
  return null;
}

/** Son 3 günün hesap-düzeyi harcamasını ad_spend'e (Meta) yazar. */
export async function pullMetaSpendForTenant(tenantId: string): Promise<{ days: number } | { error: string }> {
  const kp = service("karpanel");
  const { data: conn } = await kp
    .from("connections")
    .select("access_token, config, status")
    .eq("tenant_id", tenantId)
    .eq("provider", "meta")
    .maybeSingle();
  if (!conn || conn.status !== "active" || !conn.access_token) return { error: "Meta bağlı değil." };
  const config = (conn.config ?? {}) as { ad_account_id?: string };
  if (!config.ad_account_id) return { error: "Reklam hesabı kimliği eksik." };

  const until = new Date().toISOString().slice(0, 10);
  const since = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
  let rows: { date_start?: string; spend?: string }[] = [];
  try {
    const response = await fetch(
      `${GRAPH}/act_${config.ad_account_id}/insights?level=account&fields=spend&time_increment=1` +
        `&time_range=${encodeURIComponent(JSON.stringify({ since, until }))}` +
        `&access_token=${encodeURIComponent(conn.access_token)}`,
      { signal: AbortSignal.timeout(META_TIMEOUT_MS) },
    );
    const body = (await response.json()) as { data?: typeof rows; error?: { message?: string } };
    if (!response.ok || body.error) return { error: body.error?.message ?? `Meta ${response.status}` };
    rows = body.data ?? [];
  } catch {
    return { error: "Meta'ya ulaşılamadı." };
  }

  let days = 0;
  for (const row of rows) {
    const date = row.date_start;
    const amount = Number(row.spend ?? 0);
    if (!date || !Number.isFinite(amount)) continue;
    const { error } = await kp
      .from("ad_spend")
      .upsert(
        { tenant_id: tenantId, spend_date: date, source: "Meta", amount },
        { onConflict: "tenant_id,spend_date,source" },
      );
    if (!error) days += 1;
  }
  await kp.from("connections").update({ last_sync_at: new Date().toISOString() }).eq("tenant_id", tenantId).eq("provider", "meta");
  return { days };
}

/** Cron: tüm aktif Meta bağlantıları için çek + bitmek üzere olan belirteçler için uyar. */
export async function runMetaDailyPull(): Promise<{ tenants: number; warned: number }> {
  const kp = service("karpanel");
  const platform = service();
  const { data: conns } = await kp
    .from("connections")
    .select("tenant_id, config")
    .eq("provider", "meta")
    .eq("status", "active");

  let warned = 0;
  for (const conn of conns ?? []) {
    await pullMetaSpendForTenant(conn.tenant_id).catch(() => {});

    const config = (conn.config ?? {}) as { expires_hint?: string };
    if (!config.expires_hint) continue;
    const daysLeft = (new Date(config.expires_hint).getTime() - Date.now()) / 864e5;
    if (daysLeft > WARN_BEFORE_DAYS || daysLeft < -1) continue;
    const { error: noticeError } = await kp
      .from("sent_notices")
      .insert({ tenant_id: conn.tenant_id, kind: "meta_token", period_key: config.expires_hint });
    if (noticeError) continue; // zaten uyarılmış

    const { data: owner } = await kp
      .from("tenant_users")
      .select("auth_user_id")
      .eq("tenant_id", conn.tenant_id)
      .eq("role", "owner")
      .limit(1)
      .maybeSingle();
    if (!owner) continue;
    const { data: profile } = await platform.from("profiles").select("email").eq("id", owner.auth_user_id).maybeSingle();
    if (!profile?.email) continue;
    const ok = await sendKardayimEmail({
      to: profile.email,
      subject: "Kârdayım — Meta erişim belirtecin bitmek üzere",
      heading: "Meta belirtecini yenile",
      paragraphs: [
        `Meta reklam bağlantının erişim belirteci ${config.expires_hint} civarında sona erecek (Meta belirteçleri ~60 gün yaşar).`,
        "Yenisini alıp Bağlantılar → Meta'dan tekrar kaydetmen yeterli — reklam harcaman kesintisiz akmaya devam eder.",
      ],
      cta: { label: "Bağlantılara git", url: `${KARDAYIM_ORIGIN}/panel/baglantilar` },
    });
    if (ok) warned += 1;
  }
  return { tenants: (conns ?? []).length, warned };
}
