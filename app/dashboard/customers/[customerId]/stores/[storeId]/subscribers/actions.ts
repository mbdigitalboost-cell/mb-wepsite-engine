"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStoreAdminAccess, requireStoreEditorAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { contactIsKnown, rowBelongsToStore, type OwnershipQueryClient } from "@/lib/auth/tenant-scope";
import { logAuditEvent } from "@/lib/auth/audit-log";
import { discountExpiresAtFromDay } from "@/lib/commerce/discount-rules";
import { safeReturnTo } from "@/components/dashboard/marketing/discounts-view";
import { sendEmail } from "@/lib/notifications/send-email";
import { sendWhatsappMessage } from "@/lib/notifications/send-whatsapp";
import { loadMarketingConsentEvidence } from "@/lib/legal/admin-legal";
import { canSendSubscriberMessage, marketingConsentStatus } from "@/lib/legal/marketing-consent";
import type { CustomerDiscountType, CustomerDiscountValueType } from "@/lib/supabase/types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I — avoids a support call over a misread code

function generateDiscountCode(): string {
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

function storeBasePath(customerId: string, storeId: string): string {
  return `/dashboard/customers/${customerId}/stores/${storeId}`;
}

function basePath(customerId: string, storeId: string): string {
  return `${storeBasePath(customerId, storeId)}/subscribers`;
}

/** Sonuc parametresini donus adresine ekler: adreste zaten sorgu varsa `&`, yoksa `?`. */
function withResultParam(target: string, param: string): string {
  return `${target}${target.includes("?") ? "&" : "?"}${param}`;
}

/**
 * store_admin+ (requireStoreAdminAccess — requireAal2 dahil, bkz. migration
 * 0036'nın kendi başlık yorumu: bir indirim tanımlamak gerçek bir finansal
 * etki, store_editor'ın içerik-düzenleme yetkisinin ötesinde). Yazma RLS
 * üzerinden, service-role client İLE DEĞİL — customer_discounts_insert_admin_tier
 * policy'si (migration 0036) zaten aynı yetki kontrolünü DB seviyesinde de
 * tekrarlıyor (bu kodun kendisi bypass edilse bile).
 *
 * 'auto' + misafir hedef kombinasyonu burada da (DB CHECK'ine ek olarak)
 * ayrıca reddediliyor — kullanıcıya ham bir constraint-violation mesajı
 * yerine anlaşılır bir Türkçe hata dönmek için.
 */
export async function createDiscountAction(customerId: string, storeId: string, formData: FormData): Promise<void> {
  const { user } = await requireStoreAdminAccess(storeId, customerId);
  const back = safeReturnTo(storeBasePath(customerId, storeId), formData.get("returnTo"));

  const targetKind = String(formData.get("targetKind") ?? "");
  const storeCustomerId = String(formData.get("storeCustomerId") ?? "").trim() || null;
  const guestEmail = String(formData.get("guestEmail") ?? "").trim() || null;
  const guestPhone = String(formData.get("guestPhone") ?? "").trim() || null;
  const discountType = String(formData.get("discountType") ?? "") as CustomerDiscountType;
  const valueType = String(formData.get("valueType") ?? "") as CustomerDiscountValueType;
  const rawValue = Number(formData.get("value"));
  const rawExpiresAt = String(formData.get("expiresAt") ?? "").trim();
  const manualCode = String(formData.get("code") ?? "").trim();

  // Faz 12 devamı — "1/2/Sınırsız" select + yanında opsiyonel serbest sayı
  // input'u: serbest input doluysa O kazanır (select bir varsayılan, tek
  // zorunlu seçenek değil — görevin kendi "gerekirse serbest sayı da
  // girilebilsin" talimatı). "unlimited" -> null (sınırsız).
  const maxUsesPreset = String(formData.get("maxUsesPreset") ?? "unlimited");
  const maxUsesCustomRaw = String(formData.get("maxUsesCustom") ?? "").trim();
  let maxUses: number | null = null;
  if (maxUsesCustomRaw) {
    const parsed = Number(maxUsesCustomRaw);
    if (!Number.isFinite(parsed) || parsed <= 0) redirect(withResultParam(back, "error=form"));
    maxUses = Math.floor(parsed);
  } else if (maxUsesPreset !== "unlimited") {
    const parsed = Number(maxUsesPreset);
    if (!Number.isFinite(parsed) || parsed <= 0) redirect(withResultParam(back, "error=form"));
    maxUses = Math.floor(parsed);
  }

  // Minimum sepet tutarı — hazır seçenek butonları (1000/5000) client'ta
  // AYNI bu input'un değerini dolduruyor (DiscountMinOrderField), yani
  // burada tek bir alan yeterli: preset/serbest ayrımı yok, ikisi de aynı
  // "minOrderAmount" input'una yazıyor.
  const minOrderAmountRaw = String(formData.get("minOrderAmount") ?? "").trim();
  let minOrderAmount: number | null = null;
  if (minOrderAmountRaw) {
    const parsed = Number(minOrderAmountRaw);
    if (!Number.isFinite(parsed) || parsed <= 0) redirect(withResultParam(back, "error=form"));
    minOrderAmount = parsed;
  }

  if (discountType !== "code" && discountType !== "auto") redirect(withResultParam(back, "error=form"));
  if (valueType !== "percentage" && valueType !== "fixed") redirect(withResultParam(back, "error=form"));
  if (!Number.isFinite(rawValue) || rawValue <= 0) redirect(withResultParam(back, "error=form"));
  if (valueType === "percentage" && rawValue > 100) redirect(withResultParam(back, "error=form"));

  if (targetKind === "registered" && !storeCustomerId) redirect(withResultParam(back, "error=form"));
  if (targetKind === "guest" && !guestEmail && !guestPhone) redirect(withResultParam(back, "error=form"));
  if (targetKind === "guest" && discountType === "auto") {
    // Migration 0036's own security decision — misafir bir 'auto' indirim
    // için oturum kimliği doğrulaması yok, sadece girilen e-posta eşleşmesi
    // sahte bir güvenlik olurdu.
    redirect(withResultParam(back, "error=guest-auto"));
  }

  const supabase = await createSupabaseServerClient();

  // Faz 29 — store_customer_id tek kolonlu FK (migration 0036): başka
  // mağazanın kayıtlı müşterisine indirim tanımlanabiliyordu.
  if (
    targetKind === "registered" &&
    !(await rowBelongsToStore(supabase as unknown as OwnershipQueryClient, "store_customers", storeCustomerId, storeId))
  ) {
    redirect(withResultParam(back, "error=form"));
  }

  const { error } = await supabase.from("customer_discounts").insert({
    store_id: storeId,
    store_customer_id: targetKind === "registered" ? storeCustomerId : null,
    guest_email: targetKind === "guest" ? guestEmail : null,
    guest_phone: targetKind === "guest" ? guestPhone : null,
    discount_type: discountType,
    code: discountType === "code" ? (manualCode || generateDiscountCode()).toUpperCase() : null,
    value_type: valueType,
    value: rawValue,
    expires_at: discountExpiresAtFromDay(rawExpiresAt),
    max_uses: maxUses,
    min_order_amount: minOrderAmount,
    created_by: user.id,
  });

  if (error) {
    console.error("[subscribers] failed to create discount:", error.message);
    // unique_violation (code already taken) is the one realistic, actionable
    // case an admin can fix by re-submitting with a different code.
    redirect(withResultParam(back, `error=${error.code === "23505" ? "code-taken" : "create-failed"}`));
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "customer_discount.create",
    entityType: "customer_discount",
    entityId: null,
    metadata: { storeId, targetKind, discountType, valueType, value: rawValue, maxUses, minOrderAmount },
  });

  revalidatePath(basePath(customerId, storeId));
  revalidatePath(`${storeBasePath(customerId, storeId)}/marketing`);
  redirect(withResultParam(back, "success=discount-created"));
}

/** store_admin+ — aynı yetki tier'ı, indirimi kalıcı silmek yerine devre dışı bırakır (migration 0036'nın kendi "no delete" duruşu). */
export async function deactivateDiscountAction(customerId: string, storeId: string, discountId: string, formData?: FormData): Promise<void> {
  const { user } = await requireStoreAdminAccess(storeId, customerId);
  const back = safeReturnTo(storeBasePath(customerId, storeId), formData?.get("returnTo"));

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("customer_discounts")
    .update({ is_active: false })
    .eq("id", discountId)
    .eq("store_id", storeId);

  if (error) {
    console.error("[subscribers] failed to deactivate discount:", error.message);
    redirect(withResultParam(back, "error=deactivate-failed"));
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "customer_discount.deactivate",
    entityType: "customer_discount",
    entityId: discountId,
    metadata: { storeId },
  });

  revalidatePath(basePath(customerId, storeId));
  revalidatePath(`${storeBasePath(customerId, storeId)}/marketing`);
  redirect(withResultParam(back, "success=discount-deactivated"));
}

/**
 * Faz 29 — bu mağazanın gerçek kitlesi: kayıtlı müşteriler + sipariş
 * verenler (Aboneler sayfasının listelediği kaynaklar). Mesaj yalnız bu
 * listedeki bir adrese/telefona gidebilir.
 */
async function loadStoreAudience(storeId: string): Promise<{ storeName: string | null; emails: string[]; phones: string[] }> {
  const supabase = await createSupabaseServerClient();
  const [{ data: store }, { data: customers }, { data: orders }] = await Promise.all([
    supabase.from("stores").select("name").eq("id", storeId).maybeSingle(),
    supabase.from("store_customers").select("email, phone").eq("store_id", storeId),
    supabase.from("orders").select("customer_email, customer_phone").eq("store_id", storeId),
  ]);
  const emails = [...(customers ?? []).map((c) => c.email), ...(orders ?? []).map((o) => o.customer_email)].filter(
    (v): v is string => Boolean(v),
  );
  const phones = [...(customers ?? []).map((c) => c.phone), ...(orders ?? []).map((o) => o.customer_phone)].filter(
    (v): v is string => Boolean(v),
  );
  return { storeName: store?.name ?? null, emails, phones };
}

/**
 * store_editor+ — bir mesaj göndermek (indirim tanımlamaktan farklı olarak)
 * finansal bir etki değil, orders'ın kendi editor-tier okuma/yazma
 * ayrımıyla aynı seviyede tutuldu.
 */
export async function sendSubscriberEmailAction(customerId: string, storeId: string, formData: FormData): Promise<void> {
  const { user } = await requireStoreEditorAccess(storeId, customerId);

  const to = String(formData.get("to") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim();
  const text = String(formData.get("message") ?? "").trim();

  if (!to || !subject || !text) redirect(`${basePath(customerId, storeId)}?error=form`);

  // Faz 29 — alıcı bu mağazanın abonesi/sipariş vereni olmalı (önceden
  // formdaki herhangi bir adrese platform göndericisiyle gidebiliyordu);
  // gönderen adı mağazanın adı.
  const audience = await loadStoreAudience(storeId);
  if (!contactIsKnown(to, audience.emails)) redirect(`${basePath(customerId, storeId)}?error=recipient`);

  // Faz 33 — ticari ileti yalnız izinli kişiye (6563 ETK m.6); izinsize yalnız
  // admin'in "ticari değil" beyanıyla (sipariş/hizmet bilgisi).
  const consentStatus = marketingConsentStatus({ email: to }, await loadMarketingConsentEvidence(storeId));
  const declaredNonCommercial = formData.get("nonCommercial") === "on";
  if (!canSendSubscriberMessage(consentStatus, declaredNonCommercial)) redirect(`${basePath(customerId, storeId)}?error=no-consent`);

  // Faz 40 — gönderen bu mağazanın kendi e-posta ayarından gelir; ayar yoksa gönderilmez.
  const result = await sendEmail({ storeId, to, subject, text });

  if (!result.sent) {
    redirect(`${basePath(customerId, storeId)}?error=email-not-sent`);
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "subscriber.email_sent",
    entityType: "store_customer",
    entityId: null,
    metadata: { storeId, to, consentStatus, declaredNonCommercial },
  });

  redirect(`${basePath(customerId, storeId)}?success=email-sent`);
}

/** store_editor+ — sendSubscriberEmailAction'la aynı yetki gerekçesi. */
export async function sendSubscriberWhatsappAction(customerId: string, storeId: string, formData: FormData): Promise<void> {
  const { user } = await requireStoreEditorAccess(storeId, customerId);

  const to = String(formData.get("to") ?? "").trim();
  const text = String(formData.get("message") ?? "").trim();

  if (!to || !text) redirect(`${basePath(customerId, storeId)}?error=form`);

  const audience = await loadStoreAudience(storeId);
  if (!contactIsKnown(to, audience.phones)) redirect(`${basePath(customerId, storeId)}?error=recipient`);

  // Faz 33 — bkz. sendSubscriberEmailAction.
  const consentStatus = marketingConsentStatus({ phone: to }, await loadMarketingConsentEvidence(storeId));
  const declaredNonCommercial = formData.get("nonCommercial") === "on";
  if (!canSendSubscriberMessage(consentStatus, declaredNonCommercial)) redirect(`${basePath(customerId, storeId)}?error=no-consent`);

  const result = await sendWhatsappMessage({ to, text });

  if (!result.sent) {
    redirect(`${basePath(customerId, storeId)}?error=whatsapp-not-sent`);
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "subscriber.whatsapp_sent",
    entityType: "store_customer",
    entityId: null,
    metadata: { storeId, to, consentStatus, declaredNonCommercial },
  });

  redirect(`${basePath(customerId, storeId)}?success=whatsapp-sent`);
}
