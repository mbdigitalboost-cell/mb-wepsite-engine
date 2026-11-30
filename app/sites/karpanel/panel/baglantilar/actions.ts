"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { backfillShopifyOrders, connectShopify } from "@/lib/sites/karpanel/shopify";
import type { PanelFormState } from "../form-state";

/** [karpanel] Bağlantılar — Shopify bağla + eski siparişleri çek. */

async function requireTenant() {
  const session = await loadKarpanelSession();
  if (!session || !session.tenant || session.lock || session.mustChangePassword) return null;
  return { tenantId: session.tenant.id };
}

const connectSchema = z.object({
  shopDomain: z.string().trim().min(4, "Mağaza adresini gir."),
  accessToken: z.string().trim().min(10, "Admin API erişim belirtecini gir."),
  webhookSecret: z.string().trim().min(10, "API gizli anahtarını gir."),
});

export async function connectShopifyAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const parsed = connectSchema.safeParse({
    shopDomain: formData.get("shopDomain"),
    accessToken: formData.get("accessToken"),
    webhookSecret: formData.get("webhookSecret"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };

  const connectError = await connectShopify(ctx.tenantId, parsed.data);
  if (connectError) return { error: connectError, success: null };

  // Bağlanır bağlanmaz eski siparişleri çek — "bağla ve unut".
  const backfill = await backfillShopifyOrders(ctx.tenantId);
  revalidatePath("/panel/baglantilar");
  revalidatePath("/panel/siparisler");
  revalidatePath("/panel");
  if (backfill.error) {
    return { error: null, success: `Mağaza bağlandı ve webhook kuruldu; eski siparişler çekilemedi (${backfill.error}) — "Eski siparişleri çek" ile tekrar dene.` };
  }
  return {
    error: null,
    success: `Mağaza bağlandı ✓ Webhook kuruldu ✓ ${backfill.inserted} eski sipariş içeri alındı${backfill.skipped > 0 ? ` (${backfill.skipped} zaten vardı)` : ""}. Yeni siparişler artık kendiliğinden düşecek.`,
  };
}

export async function resyncShopifyAction(_prev: PanelFormState, _formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const backfill = await backfillShopifyOrders(ctx.tenantId);
  revalidatePath("/panel/baglantilar");
  revalidatePath("/panel/siparisler");
  revalidatePath("/panel");
  if (backfill.error) return { error: backfill.error, success: null };
  return { error: null, success: `${backfill.inserted} yeni sipariş alındı, ${backfill.skipped} sipariş zaten vardı.` };
}
