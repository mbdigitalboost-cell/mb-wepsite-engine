import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getCurrentSite } from "@/lib/sites/current";
import { publicEnv, serverEnv } from "@/lib/config/env";
import { sendKardayimEmail } from "@/lib/sites/karpanel/email";

/**
 * [karpanel] Pazar Radarı rapor teslim ucu — MB tarafındaki rapor üreticisi
 * (zamanlanmış Claude görevi) hazırladığı HTML raporu buraya POST'lar:
 * dosya Storage'da barındırılır, talep "done" olur, müşteriye "raporun hazır"
 * ve admin'e bilgi maili gider. "processing" aksiyonu yalnız durumu ilerletip
 * müşteriye "hazırlanıyor" maili atar.
 *
 * Güvenlik: yalnız saas sitesinde açıktır; x-report-secret başlığı
 * karpanel.settings 'rapor_api' kaydındaki secret ile birebir eşleşmek
 * zorundadır (service-role ile okunur; müşteriye kapalı). Kredi iadesi ve
 * "rejected" bilerek YOKTUR — başarısız tarama insan kararıdır, adminden
 * yapılır.
 */

function service(schema: "karpanel") {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) throw new Error("[karpanel-report] Supabase env eksik.");
  return createClient(publicEnv.supabaseUrl, key, {
    db: { schema },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function platformService() {
  const key = serverEnv.supabaseServiceRoleKey;
  if (!publicEnv.supabaseUrl || !key) throw new Error("[karpanel-report] Supabase env eksik.");
  return createClient(publicEnv.supabaseUrl, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

interface ReportBody {
  requestId?: string;
  action?: "processing" | "done";
  html?: string;
  note?: string;
  /** Teslim edilmiş bir raporun dosyasını yenile: durum/tarih korunur, MAİL ATILMAZ. */
  revise?: boolean;
}

async function ownerEmail(kp: ReturnType<typeof service>, tenantId: string): Promise<{ email: string | null; name: string }> {
  const { data: owner } = await kp.from("tenant_users").select("auth_user_id").eq("tenant_id", tenantId).eq("role", "owner").limit(1).maybeSingle();
  if (!owner) return { email: null, name: "" };
  const { data: profile } = await platformService().from("profiles").select("email, full_name").eq("id", owner.auth_user_id).maybeSingle();
  return { email: profile?.email ?? null, name: profile?.full_name ?? "" };
}

export async function POST(request: Request) {
  if (getCurrentSite().kind !== "saas") {
    return NextResponse.json({ error: "not here" }, { status: 404 });
  }
  const kp = service("karpanel");
  const { data: setting } = await kp.from("settings").select("value").eq("key", "rapor_api").maybeSingle();
  const secret = (setting?.value as { secret?: string } | null)?.secret ?? "";
  const given = request.headers.get("x-report-secret") ?? "";
  if (!secret || given !== secret) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: ReportBody;
  try {
    body = (await request.json()) as ReportBody;
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const { requestId, action } = body;
  if (!requestId || !/^[0-9a-f-]{36}$/.test(requestId) || (action !== "processing" && action !== "done")) {
    return NextResponse.json({ error: "bad input" }, { status: 400 });
  }

  const { data: req } = await kp
    .from("analysis_requests")
    .select("id, tenant_id, url, status")
    .eq("id", requestId)
    .maybeSingle();
  if (!req) return NextResponse.json({ error: "request not found" }, { status: 404 });

  // Revizyon: teslim edilmiş raporun DOSYASINI yenile (aynı public URL),
  // durumu ve teslim tarihini koru, müşteriye tekrar mail atma.
  if (body.revise && action === "done" && req.status === "done") {
    const html = body.html ?? "";
    if (html.length < 500 || html.length > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "html missing/too short/too big" }, { status: 400 });
    }
    const { error: reviseError } = await kp.storage
      .from("karpanel-reports")
      .upload(`${requestId}.html`, Buffer.from(html, "utf8"), { contentType: "text/html; charset=utf-8", upsert: true });
    if (reviseError) return NextResponse.json({ error: `upload: ${reviseError.message}` }, { status: 500 });
    if (body.note) await kp.from("analysis_requests").update({ admin_note: body.note }).eq("id", requestId);
    return NextResponse.json({ ok: true, status: "revised", mailed: false });
  }

  if (req.status === "done" || req.status === "rejected") {
    return NextResponse.json({ ok: true, skipped: `already ${req.status}` });
  }

  const customer = await ownerEmail(kp, req.tenant_id);
  let mailed = false;

  if (action === "processing") {
    await kp.from("analysis_requests").update({ status: "processing", admin_note: body.note ?? null }).eq("id", requestId);
    if (customer.email) {
      mailed = await sendKardayimEmail({
        to: customer.email,
        subject: "Pazar Radarı — analizin hazırlanıyor 🔍",
        heading: "Analizin mutfakta",
        paragraphs: [
          `${req.url} için istediğin derin analiz hazırlanmaya başladı.`,
          "Rapor hazır olduğunda panelindeki Pazar Radarı ekranına düşecek ve sana ayrıca mail atacağız.",
        ],
        cta: { label: "Pazar Radarı'nı aç", url: "https://www.kardayim.com/panel/pazar-radari" },
      });
    }
    return NextResponse.json({ ok: true, status: "processing", mailed });
  }

  // action === "done"
  const html = body.html ?? "";
  if (html.length < 500) return NextResponse.json({ error: "html missing/too short" }, { status: 400 });
  if (html.length > 5 * 1024 * 1024) return NextResponse.json({ error: "html too big" }, { status: 400 });

  const objectPath = `${requestId}.html`;
  const { error: uploadError } = await kp.storage
    .from("karpanel-reports")
    .upload(objectPath, Buffer.from(html, "utf8"), { contentType: "text/html; charset=utf-8", upsert: true });
  if (uploadError) return NextResponse.json({ error: `upload: ${uploadError.message}` }, { status: 500 });
  const reportPath = kp.storage.from("karpanel-reports").getPublicUrl(objectPath).data.publicUrl;

  const { error: updateError } = await kp
    .from("analysis_requests")
    .update({ status: "done", report_path: reportPath, admin_note: body.note ?? null, completed_at: new Date().toISOString() })
    .eq("id", requestId);
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

  if (customer.email) {
    mailed = await sendKardayimEmail({
      to: customer.email,
      subject: "Pazar Radarı — raporun hazır ✅",
      heading: "Analizin tamamlandı",
      paragraphs: [
        `${req.url} için istediğin derin analiz hazır.`,
        "Raporu panelindeki Pazar Radarı ekranından açabilirsin; karar kartı en üstte.",
      ],
      cta: { label: "Raporu aç", url: "https://www.kardayim.com/panel/pazar-radari" },
    });
  }

  // Admin'e bilgi (best-effort): bildirim ayarındaki adres.
  try {
    const { data: notify } = await kp.from("settings").select("value").eq("key", "bildirim").maybeSingle();
    const adminEmail = (notify?.value as { admin_email?: string } | null)?.admin_email;
    if (adminEmail) {
      await sendKardayimEmail({
        to: adminEmail,
        subject: `Kârdayım — rapor otomatik teslim edildi (${req.url})`,
        heading: "Rapor yüklendi",
        paragraphs: [`Talep ${requestId} için rapor üretildi, barındırıldı ve müşteriye mail gitti.`, reportPath],
      });
    }
  } catch (error) {
    console.error("[karpanel-report] admin maili:", error);
  }

  return NextResponse.json({ ok: true, status: "done", reportPath, mailed });
}
