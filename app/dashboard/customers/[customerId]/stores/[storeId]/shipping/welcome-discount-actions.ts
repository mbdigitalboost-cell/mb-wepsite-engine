"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStoreAdminAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logAuditEvent } from "@/lib/auth/audit-log";
import type { Json } from "@/lib/supabase/types";
import { WELCOME_DISCOUNT_MAX_PERCENT, withWelcomeDiscountPercent } from "@/lib/commerce/welcome-discount-rules";

/**
 * Vitrin V2 — ilk üyelik (hoş geldin) indirimi yüzdesi (store_admin+; RLS:
 * store_settings admin-tier). Değer store_settings.customer_settings JSON'una
 * yazılır; diğer anahtarlar korunur. 0 = kapalı. Değişiklik yalnız bundan
 * sonra üye olanları etkiler (açılmış satırlar değişmez).
 */
const schema = z.object({
  percent: z.coerce.number().min(0, "Yüzde negatif olamaz.").max(WELCOME_DISCOUNT_MAX_PERCENT, `En fazla %${WELCOME_DISCOUNT_MAX_PERCENT}.`),
});

export async function updateWelcomeDiscountAction(customerId: string, storeId: string, formData: FormData): Promise<void> {
  const { user } = await requireStoreAdminAccess(storeId, customerId);
  const base = `/dashboard/customers/${customerId}/stores/${storeId}/shipping`;

  const parsed = schema.safeParse({ percent: String(formData.get("welcomeDiscountPercent") ?? "0").replace(",", ".").trim() || "0" });
  if (!parsed.success) redirect(`${base}?hosgeldin=hata#hosgeldin-indirimi`);

  const supabase = await createSupabaseServerClient();
  const { data: current, error: readError } = await supabase.from("store_settings").select("customer_settings").eq("store_id", storeId).maybeSingle();
  if (readError) {
    console.error("[welcome-discount] settings read failed:", readError.message);
    redirect(`${base}?hosgeldin=hata#hosgeldin-indirimi`);
  }
  const next = withWelcomeDiscountPercent(current?.customer_settings, parsed.data.percent);
  const { error } = await supabase.from("store_settings").upsert({ store_id: storeId, customer_settings: next as Json }, { onConflict: "store_id" });
  if (error) {
    console.error("[welcome-discount] save failed:", error.message);
    redirect(`${base}?hosgeldin=hata#hosgeldin-indirimi`);
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "store.welcome_discount_update",
    entityType: "store",
    entityId: storeId,
    metadata: { welcomeDiscountPercent: Number(next.welcome_discount_percent) },
  });

  revalidatePath(base);
  redirect(`${base}?hosgeldin=kaydedildi#hosgeldin-indirimi`);
}
