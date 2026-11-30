"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { backfillShopifyOrders, resetShopifyConnection, saveShopifySigning } from "@/lib/sites/karpanel/shopify";
import { connectMeta } from "@/lib/sites/karpanel/meta-ads";
import { enableBasitKargo } from "@/lib/sites/karpanel/kargo";
import type { PanelFormState } from "../form-state";

/** [karpanel] Bağlantılar — Shopify bağla + eski siparişleri çek. */

async function requireTenant() {
  const session = await loadKarpanelSession();
  if (!session || !session.tenant || session.lock || session.mustChangePassword) return null;
  return { tenantId: session.tenant.id };
}

const signingSchema = z.object({
  signingKey: z.string().trim().min(10, "İmzalama anahtarını gir — Shopify'daki webhook sayfasının en altında yazar."),
  shopDomain: z.string().trim().optional(),
  accessToken: z.string().trim().optional(),
});

export async function saveShopifyKeyAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const parsed = signingSchema.safeParse({
    signingKey: formData.get("signingKey"),
    shopDomain: formData.get("shopDomain") ?? undefined,
    accessToken: formData.get("accessToken") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form.", success: null };

  const saveError = await saveShopifySigning(ctx.tenantId, parsed.data);
  if (saveError) return { error: saveError, success: null };

  // Belirteç de verildiyse eski siparişleri hemen çek — "kaydet ve unut".
  let backfillNote = "";
  if (parsed.data.accessToken) {
    const backfill = await backfillShopifyOrders(ctx.tenantId);
    backfillNote = backfill.error
      ? ` Eski siparişler çekilemedi (${backfill.error})`
      : ` ${backfill.inserted} eski sipariş içeri alındı${backfill.skipped > 0 ? ` (${backfill.skipped} zaten vardı)` : ""}.`;
  }
  revalidatePath("/panel/baglantilar");
  revalidatePath("/panel/siparisler");
  revalidatePath("/panel");
  return {
    error: null,
    success: `Anahtar kaydedildi ✓${backfillNote} Shopify'daki webhook satırından "Test bildirimi gönder"e basarsan bağlantı "Bağlı" olur; ilk gerçek sipariş de aynı işi görür.`,
  };
}

export async function resetShopifyAction(_prev: PanelFormState, _formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const error = await resetShopifyConnection(ctx.tenantId);
  if (error) return { error, success: null };
  revalidatePath("/panel/baglantilar");
  return { error: null, success: "Bağlantı sıfırlandı — yeni webhook adresin aşağıda. Shopify'daki eski webhook'u silip yenisini ekle." };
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
