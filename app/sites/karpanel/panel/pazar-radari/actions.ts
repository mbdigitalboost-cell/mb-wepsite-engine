"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import type { PanelFormState } from "../form-state";

/**
 * [karpanel] Pazar Radarı talebi. Kural denetimi + kredi düşümü SUNUCUDA,
 * security-definer karpanel.request_analysis() içinde tek işlemde yapılır
 * (günlük derin limiti, aylık Lite hakkı, cache bedavası, bakiye).
 * Uygulama service role KULLANMAZ; defter müşteriye yazıma kapalıdır.
 */

const requestSchema = z.object({
  url: z.string().trim().min(8, "Site adresini gir.").max(500),
  kind: z.enum(["deep", "lite"]),
});

export async function requestAnalysisAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const session = await loadKarpanelSession();
  if (!session?.tenant || session.lock || session.mustChangePassword) {
    return { error: "Oturum bulunamadı.", success: null };
  }
  const parsed = requestSchema.safeParse({ url: formData.get("url"), kind: formData.get("kind") ?? "deep" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };

  const kp = await createKarpanelDataClient();
  const { data, error } = await kp.rpc("request_analysis", {
    p_tenant_id: session.tenant.id,
    p_url: parsed.data.url,
    p_kind: parsed.data.kind,
  });
  if (error) return { error: error.message, success: null };

  const result = (data ?? {}) as { cost?: number; cached?: boolean };
  revalidatePath("/panel/pazar-radari");
  const note =
    parsed.data.kind === "lite"
      ? "Lite talebin alındı (aylık hakkından)."
      : result.cached
        ? "Talebin alındı — bu site yakın zamanda analiz edildiği için kredi düşülmedi."
        : `Talebin alındı, ${result.cost ?? 1} kredi düşüldü.`;
  return { error: null, success: `${note} Raporun hazırlanınca burada görünecek.` };
}
