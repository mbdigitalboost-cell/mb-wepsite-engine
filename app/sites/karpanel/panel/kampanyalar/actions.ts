"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { karpanelPhoneHash } from "@/lib/sites/karpanel/phone";
import type { PanelFormState } from "../form-state";

/**
 * [karpanel] Kampanyalar — WhatsApp (wa.me) kampanya şablonları.
 * Panel MESAJ GÖNDERMEZ: mağaza sahibi her alıcı için tek tık wa.me linkiyle
 * kendi WhatsApp'ından gönderir (ticari ileti sorumluluğu kendinde).
 * "Beni yazma" diyen müşteri optouts'a hash'le işlenir ve listeden düşer.
 */

async function requireTenant() {
  const session = await loadKarpanelSession();
  if (!session || !session.tenant || session.lock || session.mustChangePassword) return null;
  return { tenantId: session.tenant.id };
}

const campaignSchema = z.object({
  name: z.string().trim().min(2, "Kampanya adı gir.").max(120),
  message: z.string().trim().min(5, "Mesaj metni gir.").max(1000),
});

export async function createCampaignAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const parsed = campaignSchema.safeParse({ name: formData.get("name"), message: formData.get("message") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };

  const kp = await createKarpanelDataClient();
  const { error } = await kp
    .from("campaigns")
    .insert({ tenant_id: ctx.tenantId, name: parsed.data.name, message: parsed.data.message });
  if (error) return { error: error.message, success: null };
  revalidatePath("/panel/kampanyalar");
  return { error: null, success: "Kampanya kaydedildi — aşağıdaki listeden gönderime başla." };
}

export async function addOptoutAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const phone = String(formData.get("phone") ?? "").trim();
  const hash = phone ? karpanelPhoneHash(phone) : null;
  if (!hash) return { error: "Telefon numarası gir.", success: null };

  const kp = await createKarpanelDataClient();
  const { error } = await kp
    .from("optouts")
    .upsert({ tenant_id: ctx.tenantId, phone_hash: hash }, { onConflict: "tenant_id,phone_hash", ignoreDuplicates: true });
  if (error) return { error: error.message, success: null };
  revalidatePath("/panel/kampanyalar");
  return { error: null, success: "Numara kampanya listelerinden çıkarıldı." };
}
