"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createUserWithPassword, resetUserPassword } from "@/lib/auth/create-user-with-password";
import { logAuditEvent } from "@/lib/auth/audit-log";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createKarpanelAdminClient, describeKarpanelDbError } from "./karpanel-db";
import { sendKardayimEmailFromPanel } from "./email";
import type { CreateTenantFormState, SimpleFormState, TenantUserFormState } from "./form-state";

/**
 * [panel] Kârdayım yönetim action'ları — Faz 2b.
 *
 * Her action: requireAdmin() → karpanel şemasına sabit service-role istemci →
 * tenant_id'li sorgu → audit log ("karpanel.*" action adlarıyla; customerId
 * null çünkü Kârdayım tenant'ı bir platform müşterisi DEĞİL, metadata'da
 * tenantId taşınır). Kredi hareketleri yalnız EKLENİR (defter); yanlış
 * yükleme ters kayıtla düzeltilir, satır silinmez.
 *
 * Doğrulama şemaları bilerek burada (lib/validation ortak motor olduğu için
 * karpanel'e özgü şemalar oraya yazılmaz — izolasyon kuralı 5).
 */

const slugSchema = z
  .string()
  .regex(/^[a-z0-9-]{2,60}$/, "Kısa ad yalnız küçük harf, rakam ve tire olabilir (2-60 karakter).");

const createTenantSchema = z.object({
  name: z.string().trim().min(1, "Mağaza adı gerekli.").max(120),
  slug: slugSchema,
  email: z.string().trim().email("Geçerli bir e-posta girin."),
  fullName: z.string().trim().min(1, "Ad soyad gerekli.").max(120),
  demoDays: z.coerce.number().int().min(0).max(365),
});

export async function createTenantAction(
  _prev: CreateTenantFormState,
  formData: FormData,
): Promise<CreateTenantFormState> {
  const { user } = await requireAdmin();

  const parsed = createTenantSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    email: formData.get("email"),
    fullName: formData.get("fullName"),
    demoDays: formData.get("demoDays") ?? 7,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const { name, slug, email, fullName, demoDays } = parsed.data;

  const kp = createKarpanelAdminClient();

  // Önce tenant: slug çakışması hesabı hiç açmadan dönsün.
  const demoExpires = demoDays > 0 ? new Date(Date.now() + demoDays * 864e5).toISOString() : null;
  const { data: tenant, error: tenantError } = await kp
    .from("tenants")
    .insert({ name, slug, demo_expires_at: demoExpires })
    .select("id")
    .single();
  if (tenantError || !tenant) {
    return { error: describeKarpanelDbError(tenantError?.message ?? "Tenant oluşturulamadı."), success: null };
  }

  const created = await createUserWithPassword({ email, fullName });
  if (!created.ok || !created.userId || !created.tempPassword) {
    await kp.from("tenants").delete().eq("id", tenant.id); // yarım kayıt bırakma
    return { error: created.error ?? "Giriş hesabı oluşturulamadı.", success: null };
  }

  const { error: mapError } = await kp
    .from("tenant_users")
    .insert({ tenant_id: tenant.id, auth_user_id: created.userId, role: "owner" });
  if (mapError) {
    return {
      error: `Tenant ve hesap oluşturuldu ama eşleme yazılamadı: ${mapError.message}. Müşteri sayfasından kullanıcıyı yeniden ekleyin.`,
      success: null,
    };
  }

  await logAuditEvent({
    userId: user.id,
    customerId: null,
    action: "karpanel.tenant.create",
    entityType: "karpanel_tenant",
    entityId: tenant.id,
    metadata: { name, slug, email, demoDays },
  });

  revalidatePath("/dashboard/karpanel");
  return {
    error: null,
    success: { email, tempPassword: created.tempPassword, tenantId: tenant.id, tenantName: name },
  };
}

const statusSchema = z.object({
  tenantId: z.string().uuid(),
  status: z.enum(["pending", "demo", "active", "frozen", "closed"]),
  demoExpiresAt: z.string().trim(),
  subscriptionUntil: z.string().trim(),
  subscriptionNote: z.string().trim().max(300),
});

export async function updateTenantStatusAction(
  _prev: SimpleFormState,
  formData: FormData,
): Promise<SimpleFormState> {
  const { user } = await requireAdmin();
  const parsed = statusSchema.safeParse({
    tenantId: formData.get("tenantId"),
    status: formData.get("status"),
    demoExpiresAt: formData.get("demoExpiresAt") ?? "",
    subscriptionUntil: formData.get("subscriptionUntil") ?? "",
    subscriptionNote: formData.get("subscriptionNote") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const { tenantId, status, demoExpiresAt, subscriptionUntil, subscriptionNote } = parsed.data;

  const kp = createKarpanelAdminClient();
  const { error } = await kp
    .from("tenants")
    .update({
      status,
      demo_expires_at: demoExpiresAt ? new Date(`${demoExpiresAt}T23:59:59+03:00`).toISOString() : null,
      subscription_until: subscriptionUntil ? new Date(`${subscriptionUntil}T23:59:59+03:00`).toISOString() : null,
      subscription_note: subscriptionNote || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", tenantId);
  if (error) return { error: describeKarpanelDbError(error.message), success: null };

  await logAuditEvent({
    userId: user.id,
    customerId: null,
    action: "karpanel.tenant.status",
    entityType: "karpanel_tenant",
    entityId: tenantId,
    metadata: { status, demoExpiresAt, subscriptionUntil },
  });
  revalidatePath(`/dashboard/karpanel/${tenantId}`);
  revalidatePath("/dashboard/karpanel");
  return { error: null, success: "Durum güncellendi." };
}

/**
 * Üye olma onayı (tek tık): pending → demo + süre. Başvuran telefonuna
 * WhatsApp'tan haber vermek admin'e kalır (uygulama e-posta göndermez).
 */
/**
 * Demo süresi varsayılanı tek kaynaktan: karpanel.settings 'abonelik'.demo_gun.
 * Müşteriye üye ol ekranında yazdığımız süre ile onayda uygulanan süre
 * ayrışmasın diye (kullanıcı 01.12'de 14 → 7 yaptı, "her yerden düzelt").
 */
async function defaultDemoDays(kp: ReturnType<typeof createKarpanelAdminClient>): Promise<number> {
  const { data } = await kp.from("settings").select("value").eq("key", "abonelik").maybeSingle();
  const days = Number((data?.value as { demo_gun?: number } | null)?.demo_gun);
  return Number.isFinite(days) && days > 0 ? Math.min(days, 365) : 7;
}

export async function approveTenantAction(_prev: SimpleFormState, formData: FormData): Promise<SimpleFormState> {
  const { user } = await requireAdmin();
  const tenantId = String(formData.get("tenantId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(tenantId)) return { error: "Geçersiz müşteri.", success: null };

  const kp = createKarpanelAdminClient();
  const raw = Number(formData.get("demoDays"));
  const demoDays = Number.isFinite(raw) && raw > 0 ? Math.min(raw, 365) : await defaultDemoDays(kp);
  const { error } = await kp
    .from("tenants")
    .update({
      status: "demo",
      demo_expires_at: new Date(Date.now() + demoDays * 864e5).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", tenantId)
    .eq("status", "pending");
  if (error) return { error: describeKarpanelDbError(error.message), success: null };

  await logAuditEvent({
    userId: user.id,
    customerId: null,
    action: "karpanel.tenant.approve",
    entityType: "karpanel_tenant",
    entityId: tenantId,
    metadata: { demoDays },
  });

  // Hoş geldin maili — sahibine, Kârdayım göndereninden (best-effort).
  let mailNote = "";
  try {
    const [{ data: tenant }, { data: owner }] = await Promise.all([
      kp.from("tenants").select("name").eq("id", tenantId).maybeSingle(),
      kp.from("tenant_users").select("auth_user_id").eq("tenant_id", tenantId).eq("role", "owner").limit(1).maybeSingle(),
    ]);
    const platformAdmin = createSupabaseAdminClient();
    const { data: profile } = owner
      ? await platformAdmin.from("profiles").select("email, full_name").eq("id", owner.auth_user_id).maybeSingle()
      : { data: null };
    if (profile?.email) {
      const sent = await sendKardayimEmailFromPanel({
        to: profile.email,
        subject: "Kârdayım — hesabın onaylandı 🎉",
        heading: `Hoş geldin${profile.full_name ? ` ${profile.full_name}` : ""}!`,
        paragraphs: [
          `${tenant?.name ?? "Mağazan"} için başvurun onaylandı — ${demoDays} günlük demon başladı.`,
          "İlk adımlar: Ürünlerini maliyetleriyle ekle, Shopify mağazanı Bağlantılar'dan bağla (eski siparişlerin kendiliğinden gelir) ve net kârını gün gün izlemeye başla.",
          "Takıldığın her şeyde panel içindeki Talepler bölümünden bize yazabilirsin.",
        ],
        cta: { label: "Panele giriş yap", url: "https://www.kardayim.com" },
      });
      mailNote = sent ? " Hoş geldin maili gönderildi." : " (Hoş geldin maili gönderilemedi — loglara bak.)";
    }
  } catch (mailError) {
    console.error("[panel-kardayim] hoş geldin maili:", mailError);
    mailNote = " (Hoş geldin maili gönderilemedi.)";
  }

  revalidatePath(`/dashboard/karpanel/${tenantId}`);
  revalidatePath("/dashboard/karpanel");
  return { error: null, success: `Onaylandı — ${demoDays} günlük demo başladı.${mailNote}` };
}

const creditSchema = z.object({
  tenantId: z.string().uuid(),
  mode: z.enum(["package", "custom"]),
  packageIndex: z.coerce.number().int().min(0).max(10).optional(),
  delta: z.coerce.number().int().optional(),
  priceTry: z.coerce.number().min(0).optional(),
  reason: z.string().trim().min(1, "Sebep gerekli.").max(300),
});

export async function addCreditAction(_prev: SimpleFormState, formData: FormData): Promise<SimpleFormState> {
  const { user } = await requireAdmin();
  const parsed = creditSchema.safeParse({
    tenantId: formData.get("tenantId"),
    mode: formData.get("mode"),
    packageIndex: formData.get("packageIndex") ?? undefined,
    delta: formData.get("delta") ?? undefined,
    priceTry: formData.get("priceTry") ?? undefined,
    reason: formData.get("reason"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const { tenantId, mode, packageIndex, reason } = parsed.data;

  const kp = createKarpanelAdminClient();

  // Paketler ve geçerlilik ayarlardan okunur — fiyat/kural sabitlenmez.
  const { data: settingRows, error: settingsError } = await kp
    .from("settings")
    .select("key, value")
    .in("key", ["kredi_paketleri", "kredi_kurallari"]);
  if (settingsError) return { error: describeKarpanelDbError(settingsError.message), success: null };
  const settings = new Map((settingRows ?? []).map((row: { key: string; value: unknown }) => [row.key, row.value]));
  const packages = (settings.get("kredi_paketleri") as { adet: number; fiyat_try: number }[] | undefined) ?? [];
  const validityMonths = Number((settings.get("kredi_kurallari") as { gecerlilik_ay?: number } | undefined)?.gecerlilik_ay ?? 6);

  let delta: number;
  let priceTry: number | null;
  let packageLabel: string | null = null;
  if (mode === "package") {
    const pack = packageIndex !== undefined ? packages[packageIndex] : undefined;
    if (!pack) return { error: "Paket bulunamadı (ayarlardan silinmiş olabilir).", success: null };
    delta = pack.adet;
    priceTry = pack.fiyat_try;
    packageLabel = `${pack.adet}'li paket`;
  } else {
    if (!parsed.data.delta || parsed.data.delta === 0) return { error: "Kredi adedi 0 olamaz.", success: null };
    delta = parsed.data.delta;
    priceTry = parsed.data.priceTry ?? null;
  }

  const expiresAt = delta > 0 ? new Date(Date.now() + validityMonths * 30 * 864e5).toISOString() : null;
  const { error } = await kp.from("credit_ledger").insert({
    tenant_id: tenantId,
    delta,
    reason,
    package: packageLabel,
    price_try: priceTry,
    expires_at: expiresAt,
    created_by: user.id,
  });
  if (error) return { error: describeKarpanelDbError(error.message), success: null };

  await logAuditEvent({
    userId: user.id,
    customerId: null,
    action: "karpanel.credit.add",
    entityType: "karpanel_tenant",
    entityId: tenantId,
    metadata: { delta, priceTry, packageLabel, reason },
  });
  revalidatePath(`/dashboard/karpanel/${tenantId}`);
  return { error: null, success: `${delta > 0 ? "+" : ""}${delta} kredi işlendi.` };
}

const tenantUserSchema = z.object({
  tenantId: z.string().uuid(),
  email: z.string().trim().email("Geçerli bir e-posta girin."),
  fullName: z.string().trim().min(1, "Ad soyad gerekli.").max(120),
  role: z.enum(["owner", "staff"]),
});

export async function addTenantUserAction(
  _prev: TenantUserFormState,
  formData: FormData,
): Promise<TenantUserFormState> {
  const { user } = await requireAdmin();
  const parsed = tenantUserSchema.safeParse({
    tenantId: formData.get("tenantId"),
    email: formData.get("email"),
    fullName: formData.get("fullName"),
    role: formData.get("role") ?? "staff",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const { tenantId, email, fullName, role } = parsed.data;

  const created = await createUserWithPassword({ email, fullName });
  if (!created.ok || !created.userId || !created.tempPassword) {
    return { error: created.error ?? "Hesap oluşturulamadı.", success: null };
  }

  const kp = createKarpanelAdminClient();
  const { error } = await kp
    .from("tenant_users")
    .insert({ tenant_id: tenantId, auth_user_id: created.userId, role });
  if (error) return { error: describeKarpanelDbError(error.message), success: null };

  await logAuditEvent({
    userId: user.id,
    customerId: null,
    action: "karpanel.user.create",
    entityType: "karpanel_tenant",
    entityId: tenantId,
    metadata: { email, role },
  });
  revalidatePath(`/dashboard/karpanel/${tenantId}`);
  return { error: null, success: { email, tempPassword: created.tempPassword } };
}

export async function resetTenantUserPasswordAction(
  _prev: TenantUserFormState,
  formData: FormData,
): Promise<TenantUserFormState> {
  const { user } = await requireAdmin();
  const authUserId = String(formData.get("authUserId") ?? "");
  const email = String(formData.get("email") ?? "");
  const tenantId = String(formData.get("tenantId") ?? "");
  if (!authUserId || !tenantId) return { error: "Eksik kullanıcı bilgisi.", success: null };

  // Hesap gerçekten BU tenant'ın üyesi mi? (başka birinin şifresi sıfırlanamaz)
  const kp = createKarpanelAdminClient();
  const { data: membership } = await kp
    .from("tenant_users")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("auth_user_id", authUserId)
    .maybeSingle();
  if (!membership) return { error: "Kullanıcı bu müşteriye bağlı değil.", success: null };

  const reset = await resetUserPassword(authUserId);
  if (!reset.ok || !reset.tempPassword) return { error: reset.error ?? "Şifre sıfırlanamadı.", success: null };

  await logAuditEvent({
    userId: user.id,
    customerId: null,
    action: "karpanel.user.reset_password",
    entityType: "karpanel_tenant",
    entityId: tenantId,
    metadata: { authUserId },
  });
  return { error: null, success: { email, tempPassword: reset.tempPassword } };
}

const settingsSchema = z.object({
  abonelikAylik: z.coerce.number().min(0),
  abonelikLansman: z.coerce.number().min(0),
  lansmanAy: z.coerce.number().int().min(0),
  lansmanKisi: z.coerce.number().int().min(0),
  paketler: z
    .array(z.object({ adet: z.coerce.number().int().min(1), fiyat_try: z.coerce.number().min(0) }))
    .min(1, "En az bir kredi paketi kalmalı."),
  gecerlilikAy: z.coerce.number().int().min(1).max(60),
  gunlukDerin: z.coerce.number().int().min(0),
  aylikLite: z.coerce.number().int().min(0),
  cacheGun: z.coerce.number().int().min(0),
});

export async function updateSettingsAction(_prev: SimpleFormState, formData: FormData): Promise<SimpleFormState> {
  const { user } = await requireAdmin();

  const paketler: { adet: FormDataEntryValue | null; fiyat_try: FormDataEntryValue | null }[] = [];
  for (let i = 0; i < 6; i += 1) {
    const adet = formData.get(`paket-${i}-adet`);
    const fiyat = formData.get(`paket-${i}-fiyat`);
    if (adet !== null && String(adet).trim() !== "") paketler.push({ adet, fiyat_try: fiyat });
  }

  const parsed = settingsSchema.safeParse({
    abonelikAylik: formData.get("abonelikAylik"),
    abonelikLansman: formData.get("abonelikLansman"),
    lansmanAy: formData.get("lansmanAy"),
    lansmanKisi: formData.get("lansmanKisi"),
    paketler,
    gecerlilikAy: formData.get("gecerlilikAy"),
    gunlukDerin: formData.get("gunlukDerin"),
    aylikLite: formData.get("aylikLite"),
    cacheGun: formData.get("cacheGun"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const v = parsed.data;

  const kp = createKarpanelAdminClient();
  const now = new Date().toISOString();
  const updates = [
    { key: "abonelik", value: { aylik_try: v.abonelikAylik, lansman_try: v.abonelikLansman, lansman_ay: v.lansmanAy, lansman_kisi: v.lansmanKisi } },
    { key: "kredi_paketleri", value: v.paketler },
    { key: "kredi_kurallari", value: { gecerlilik_ay: v.gecerlilikAy, gunluk_derin: v.gunlukDerin, aylik_lite: v.aylikLite, cache_gun: v.cacheGun } },
  ];
  for (const update of updates) {
    const { error } = await kp
      .from("settings")
      .upsert({ key: update.key, value: update.value, updated_at: now, updated_by: user.id });
    if (error) return { error: describeKarpanelDbError(error.message), success: null };
  }

  await logAuditEvent({
    userId: user.id,
    customerId: null,
    action: "karpanel.settings.update",
    entityType: "karpanel_settings",
    metadata: { abonelik: updates[0].value, paketSayisi: v.paketler.length },
  });
  revalidatePath("/dashboard/karpanel/settings");
  return { error: null, success: "Ayarlar kaydedildi." };
}

const requestSchema = z.object({
  requestId: z.string().uuid(),
  status: z.enum(["pending", "processing", "done", "rejected"]),
  adminNote: z.string().trim().max(500),
  reportPath: z.string().trim().max(500),
});

export async function updateRequestAction(_prev: SimpleFormState, formData: FormData): Promise<SimpleFormState> {
  const { user } = await requireAdmin();
  const parsed = requestSchema.safeParse({
    requestId: formData.get("requestId"),
    status: formData.get("status"),
    adminNote: formData.get("adminNote") ?? "",
    reportPath: formData.get("reportPath") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const { requestId, status, adminNote } = parsed.data;
  let { reportPath } = parsed.data;

  const kp = createKarpanelAdminClient();

  // Rapor DOSYASI yüklendiyse biz barındırırız (Supabase Storage, public
  // karpanel-reports kovası) — link derdi biter, reportPath otomatik dolar.
  const reportFile = formData.get("reportFile");
  if (reportFile instanceof File && reportFile.size > 0) {
    if (reportFile.size > 10 * 1024 * 1024) return { error: "Rapor dosyası 10 MB'den büyük olamaz.", success: null };
    const extension = reportFile.name.toLowerCase().endsWith(".pdf") ? "pdf" : "html";
    const objectPath = `${requestId}.${extension}`;
    const { error: uploadError } = await kp.storage
      .from("karpanel-reports")
      .upload(objectPath, Buffer.from(await reportFile.arrayBuffer()), {
        contentType: extension === "pdf" ? "application/pdf" : "text/html; charset=utf-8",
        upsert: true,
      });
    if (uploadError) return { error: `Rapor yüklenemedi: ${uploadError.message}`, success: null };
    reportPath = kp.storage.from("karpanel-reports").getPublicUrl(objectPath).data.publicUrl;
  }

  const { data: updated, error } = await kp
    .from("analysis_requests")
    .update({
      status,
      admin_note: adminNote || null,
      report_path: reportPath || null,
      completed_at: status === "done" || status === "rejected" ? new Date().toISOString() : null,
    })
    .eq("id", requestId)
    .select("tenant_id, url")
    .maybeSingle();
  if (error) return { error: describeKarpanelDbError(error.message), success: null };

  // Başarısız tarama = kredi iadesi (plan kuralı). Aynı talep için bir kez:
  // iade kaydı talebin id'siyle etiketlenir, varsa tekrar yazılmaz.
  let refundNote = "";
  if (status === "rejected") {
    const { data: request } = await kp
      .from("analysis_requests")
      .select("tenant_id, credit_cost")
      .eq("id", requestId)
      .maybeSingle();
    if (request && request.credit_cost > 0) {
      const refundReason = `Pazar Radarı iadesi (talep ${requestId})`;
      const { data: existing } = await kp
        .from("credit_ledger")
        .select("id")
        .eq("tenant_id", request.tenant_id)
        .eq("reason", refundReason)
        .maybeSingle();
      if (!existing) {
        const { error: refundError } = await kp.from("credit_ledger").insert({
          tenant_id: request.tenant_id,
          delta: request.credit_cost,
          reason: refundReason,
          created_by: user.id,
        });
        if (refundError) return { error: `Talep güncellendi ama iade yazılamadı: ${refundError.message}`, success: null };
        refundNote = ` ${request.credit_cost} kredi iade edildi.`;
      }
    }
  }

  // Müşteriye durum maili (best-effort): hazırlanıyor / hazır / yapılamadı.
  let mailNote = "";
  if (updated && (status === "processing" || status === "done" || status === "rejected")) {
    try {
      const { data: owner } = await kp
        .from("tenant_users")
        .select("auth_user_id")
        .eq("tenant_id", updated.tenant_id)
        .eq("role", "owner")
        .limit(1)
        .maybeSingle();
      const platformAdmin = createSupabaseAdminClient();
      const { data: profile } = owner
        ? await platformAdmin.from("profiles").select("email").eq("id", owner.auth_user_id).maybeSingle()
        : { data: null };
      if (profile?.email) {
        const content =
          status === "processing"
            ? {
                subject: "Kârdayım — analizin hazırlanıyor",
                heading: "Analizin mutfakta 👨‍🍳",
                paragraphs: [`${updated.url} için talebin işleme alındı. Rapor hazır olunca haber vereceğiz.`],
                cta: { label: "Taleplerimi gör", url: "https://www.kardayim.com/panel/pazar-radari" },
              }
            : status === "done"
              ? {
                  subject: "Kârdayım — raporun hazır 🎉",
                  heading: "Analiz raporun hazır",
                  paragraphs: [`${updated.url} için istediğin analiz tamamlandı. Panelden tek tıkla açabilirsin.`],
                  cta: reportPath
                    ? { label: "Raporu aç", url: reportPath }
                    : { label: "Panele git", url: "https://www.kardayim.com/panel/pazar-radari" },
                }
              : {
                  subject: "Kârdayım — analiz talebin yapılamadı",
                  heading: "Bu talebi tamamlayamadık",
                  paragraphs: [
                    `${updated.url} için analiz tamamlanamadı${adminNote ? ` (${adminNote})` : ""}.`,
                    "Kredin otomatik iade edildi — dilersen başka bir adresle yeni talep açabilirsin.",
                  ],
                  cta: { label: "Yeni talep aç", url: "https://www.kardayim.com/panel/pazar-radari" },
                };
        const sent = await sendKardayimEmailFromPanel({ to: profile.email, ...content });
        mailNote = sent ? " Müşteriye mail gitti." : " (Müşteri maili gönderilemedi.)";
      }
    } catch (mailError) {
      console.error("[panel-kardayim] talep maili:", mailError);
      mailNote = " (Müşteri maili gönderilemedi.)";
    }
  }

  await logAuditEvent({
    userId: user.id,
    customerId: null,
    action: "karpanel.request.update",
    entityType: "karpanel_analysis_request",
    entityId: requestId,
    metadata: { status, refunded: refundNote !== "" },
  });
  revalidatePath("/dashboard/karpanel/requests");
  return { error: null, success: `Talep güncellendi.${refundNote}${mailNote}` };
}

const supportReplySchema = z.object({
  requestId: z.string().uuid(),
  status: z.enum(["open", "answered", "closed"]),
  adminReply: z.string().trim().max(2000),
});

export async function replySupportRequestAction(_prev: SimpleFormState, formData: FormData): Promise<SimpleFormState> {
  const { user } = await requireAdmin();
  const parsed = supportReplySchema.safeParse({
    requestId: formData.get("requestId"),
    status: formData.get("status"),
    adminReply: formData.get("adminReply") ?? "",
  });
  if (!parsed.success) return { error: "Geçersiz form.", success: null };
  const { requestId, status, adminReply } = parsed.data;

  const kp = createKarpanelAdminClient();
  const { data: request, error } = await kp
    .from("support_requests")
    .update({
      status,
      admin_reply: adminReply || null,
      replied_at: adminReply ? new Date().toISOString() : null,
    })
    .eq("id", requestId)
    .select("tenant_id")
    .maybeSingle();
  if (error) return { error: describeKarpanelDbError(error.message), success: null };

  await logAuditEvent({
    userId: user.id,
    customerId: null,
    action: "karpanel.support.reply",
    entityType: "karpanel_support_request",
    entityId: requestId,
    metadata: { status, tenantId: request?.tenant_id ?? null },
  });
  if (request?.tenant_id) revalidatePath(`/dashboard/karpanel/${request.tenant_id}`);
  revalidatePath("/dashboard/karpanel");
  return { error: null, success: "Cevap kaydedildi — müşteri panelinde görünür." };
}
