"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import type { PanelFormState } from "../form-state";

/** [karpanel] Destek/istek talebi oluşturma (cevap panelden gelir). */

const supportSchema = z.object({
  subject: z.string().trim().min(2, "Konu gir.").max(160),
  message: z.string().trim().min(2, "Talebini yaz.").max(2000),
});

export async function createSupportRequestAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const session = await loadKarpanelSession();
  if (!session?.tenant || session.lock || session.mustChangePassword) return { error: "Oturum bulunamadı.", success: null };
  const parsed = supportSchema.safeParse({ subject: formData.get("subject"), message: formData.get("message") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };

  const kp = await createKarpanelDataClient();
  const { error } = await kp.from("support_requests").insert({
    tenant_id: session.tenant.id,
    created_by: session.user.id,
    subject: parsed.data.subject,
    message: parsed.data.message,
  });
  if (error) return { error: error.message, success: null };
  revalidatePath("/panel/talepler");
  return { error: null, success: "Talebin alındı — cevap burada görünecek." };
}
