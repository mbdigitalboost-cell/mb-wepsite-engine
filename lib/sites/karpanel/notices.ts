import "server-only";

import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "@/lib/config/env";
import { KARDAYIM_ORIGIN, sendKardayimEmail } from "./email";

/**
 * [karpanel] Günlük uyarı e-postaları (cron) — belgeli service-role istisnası.
 * Demo'su ya da aboneliği 3 gün içinde bitecek mağazaların SAHİPLERİNE bir
 * kez mail atar. Tekrar koruması sent_notices tablosunda: aynı bitiş tarihi
 * için ikinci mail gitmez; tarih uzatılırsa yeni tarih = yeni uyarı hakkı.
 */

const WARN_DAYS = 3;

function service(schema?: "karpanel") {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) throw new Error("[karpanel-notices] Supabase env eksik.");
  return createClient(publicEnv.supabaseUrl, key, {
    ...(schema ? { db: { schema } } : {}),
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

interface ExpiringTenant {
  id: string;
  name: string;
  date: string; // bitiş günü (YYYY-MM-DD)
  kind: "demo_uyari" | "abonelik_uyari";
}

export async function runKardayimDailyNotices(): Promise<{ checked: number; sent: number }> {
  const kp = service("karpanel");
  const platform = service();
  const now = Date.now();
  const horizon = new Date(now + WARN_DAYS * 864e5).toISOString();
  const nowIso = new Date(now).toISOString();

  const [demoResult, subResult] = await Promise.all([
    kp.from("tenants").select("id, name, demo_expires_at").eq("status", "demo").not("demo_expires_at", "is", null).gte("demo_expires_at", nowIso).lte("demo_expires_at", horizon),
    kp.from("tenants").select("id, name, subscription_until").eq("status", "active").not("subscription_until", "is", null).gte("subscription_until", nowIso).lte("subscription_until", horizon),
  ]);
  const expiring: ExpiringTenant[] = [
    ...(demoResult.data ?? []).map((tenant) => ({ id: tenant.id, name: tenant.name, date: String(tenant.demo_expires_at).slice(0, 10), kind: "demo_uyari" as const })),
    ...(subResult.data ?? []).map((tenant) => ({ id: tenant.id, name: tenant.name, date: String(tenant.subscription_until).slice(0, 10), kind: "abonelik_uyari" as const })),
  ];

  let sent = 0;
  for (const tenant of expiring) {
    // Aynı bitiş için daha önce uyarıldıysa atla (insert unique'e çarpar).
    const { error: noticeError } = await kp
      .from("sent_notices")
      .insert({ tenant_id: tenant.id, kind: tenant.kind, period_key: tenant.date });
    if (noticeError) continue; // unique ihlali = zaten uyarılmış

    const { data: owner } = await kp
      .from("tenant_users")
      .select("auth_user_id")
      .eq("tenant_id", tenant.id)
      .eq("role", "owner")
      .limit(1)
      .maybeSingle();
    if (!owner) continue;
    const { data: profile } = await platform.from("profiles").select("email, full_name").eq("id", owner.auth_user_id).maybeSingle();
    if (!profile?.email) continue;

    const isDemo = tenant.kind === "demo_uyari";
    const ok = await sendKardayimEmail({
      to: profile.email,
      subject: isDemo ? "Kârdayım — demon bitmek üzere" : "Kârdayım — aboneliğin bitmek üzere",
      heading: isDemo ? `${tenant.name} için demo süresi bitiyor` : `${tenant.name} aboneliği bitiyor`,
      paragraphs: [
        `Merhaba${profile.full_name ? ` ${profile.full_name}` : ""},`,
        isDemo
          ? `Demo sürümün ${tenant.date} günü sona eriyor. Kârını takip etmeye ara vermemek için aboneliğe geçmen yeterli.`
          : `Aboneliğin ${tenant.date} günü sona eriyor. Kesinti yaşamamak için yenilemeyi unutma.`,
        "Panelden Talepler bölümüne yazman yeterli — gerisini biz halledelim.",
      ],
      cta: { label: "Panele git", url: `${KARDAYIM_ORIGIN}/panel/talepler` },
    });
    if (ok) sent += 1;
  }

  return { checked: expiring.length, sent };
}
