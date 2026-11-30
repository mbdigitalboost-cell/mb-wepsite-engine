"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { backfillShopifyOrders, connectShopify } from "@/lib/sites/karpanel/shopify";
import { connectMeta } from "@/lib/sites/karpanel/meta-ads";
import { enableBasitKargo } from "@/lib/sites/karpanel/kargo";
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

const metaSchema = z.object({
  adAccountId: z.string().trim().min(5, "Reklam hesabı kimliğini gir."),
  accessToken: z.string().trim().min(30, "Erişim belirtecini gir."),
});

export async function connectMetaAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const parsed = metaSchema.safeParse({
    adAccountId: formData.get("adAccountId"),
    accessToken: formData.get("accessToken"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };
  const error = await connectMeta(ctx.tenantId, parsed.data);
  if (error) return { error, success: null };
  revalidatePath("/panel/baglantilar");
  revalidatePath("/panel/reklam");
  revalidatePath("/panel");
  return { error: null, success: "Meta bağlandı ✓ Son günlerin harcaması çekildi; her sabah otomatik güncellenecek." };
}

export async function enableKargoAction(_prev: PanelFormState, _formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const result = await enableBasitKargo(ctx.tenantId);
  if ("error" in result) return { error: result.error, success: null };
  revalidatePath("/panel/baglantilar");
  return { error: null, success: "Webhook adresin hazır — aşağıdan kopyalayıp Basit Kargo'da tanımla." };
}
