"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { KARDAYIM_ORIGIN, sendKardayimEmail } from "@/lib/sites/karpanel/email";
import { KARPANEL_MARKET_KEYS, karpanelMarketLabel } from "@/lib/sites/karpanel/markets";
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
  // Pazar formdan gelmezse (eski sekme, JS kapalı) varsayılana düşer;
  // asıl denetim yine sunucuda, request_analysis() içinde.
  market: z.enum(KARPANEL_MARKET_KEYS).catch("tr"),
});

export async function requestAnalysisAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const session = await loadKarpanelSession();
  if (!session?.tenant || session.lock || session.mustChangePassword) {
    return { error: "Oturum bulunamadı.", success: null };
  }
  const parsed = requestSchema.safeParse({
    url: formData.get("url"),
    kind: formData.get("kind") ?? "deep",
    market: formData.get("market") ?? "tr",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };

  const kp = await createKarpanelDataClient();
  const { data, error } = await kp.rpc("request_analysis", {
    p_tenant_id: session.tenant.id,
    p_url: parsed.data.url,
    p_kind: parsed.data.kind,
    p_market: parsed.data.market,
  });
  if (error) return { error: error.message, success: null };

  const result = (data ?? {}) as { cost?: number; cached?: boolean };
  const marketLabel = karpanelMarketLabel(parsed.data.market);

  // Bildirimler (best-effort): müşteriye "alındı", yöneticiye "yeni talep".
  // Yönetici adresi ayarlardan (settings: bildirim.admin_email) okunur.
  if (session.user.email) {
    void sendKardayimEmail({
      to: session.user.email,
      subject: "Kârdayım — analiz talebin alındı",
      heading: "Talebin sırada",
      paragraphs: [
        `${parsed.data.url} için ${marketLabel} pazarında ${parsed.data.kind === "deep" ? "derin" : "Lite"} analiz talebin alındı.`,
        "Raporun hazırlanınca hem panelinde görünecek hem de sana e-posta göndereceğiz.",
      ],
      cta: { label: "Taleplerimi gör", url: `${KARDAYIM_ORIGIN}/panel/pazar-radari` },
    });
  }
  const { data: notifySetting } = await kp.from("settings").select("value").eq("key", "bildirim").maybeSingle();
  const adminEmail = (notifySetting?.value as { admin_email?: string } | null)?.admin_email;
  if (adminEmail) {
    void sendKardayimEmail({
      to: adminEmail,
      subject: `Kârdayım — YENİ analiz talebi (${session.tenant.name})`,
      heading: "Yeni Pazar Radarı talebi",
      paragraphs: [
        `Mağaza: ${session.tenant.name}`,
        `Adres: ${parsed.data.url}`,
        `Pazar: ${marketLabel}`,
        `Tür: ${parsed.data.kind === "deep" ? "Derin (kredili)" : "Lite"}`,
        "Panel → Kârdayım → Analiz talepleri kuyruğundan işle.",
      ],
    });
  }

  // Kredi bitti maili: bu talep kredi düşürdüyse ve bakiye 0'a indiyse haber
  // ver (bir sonraki talep zaten "Yetersiz kredi" ile durur — tekrar gitmez).
  if ((result.cost ?? 0) > 0 && session.user.email) {
    const { data: ledger } = await kp.from("credit_ledger").select("delta").eq("tenant_id", session.tenant.id);
    const balance = (ledger ?? []).reduce((sum, entry) => sum + entry.delta, 0);
    if (balance <= 0) {
      void sendKardayimEmail({
        to: session.user.email,
        subject: "Kârdayım — analiz kredin bitti",
        heading: "Analiz kredin bitti",
        paragraphs: [
          "Son Pazar Radarı talebinle birlikte kredi bakiyen 0'a indi.",
          "Yeni analiz isteyebilmek için kredi yükletmen yeterli — panelden Talepler bölümünden yaz, saniyesinde tanımlayalım.",
        ],
        cta: { label: "Talep oluştur", url: `${KARDAYIM_ORIGIN}/panel/talepler` },
      });
    }
  }
  revalidatePath("/panel/pazar-radari");
  const note =
    parsed.data.kind === "lite"
      ? "Lite talebin alındı (aylık hakkından)."
      : result.cached
        ? "Talebin alındı — bu site yakın zamanda analiz edildiği için kredi düşülmedi."
        : `Talebin alındı, ${result.cost ?? 1} kredi düşüldü.`;
  return { error: null, success: `${note} ${marketLabel} pazarı için raporun hazırlanınca burada görünecek.` };
}
