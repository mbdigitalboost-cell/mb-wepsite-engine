"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireStoreAdminAccess, requireStoreEditorAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uploadStoreBrandingAsset } from "@/lib/commerce/upload-store-branding-asset";
import { storeProductsTag } from "@/lib/commerce/cache-tags";
import { logAuditEvent } from "@/lib/auth/audit-log";
import type { PatternFormState } from "./form-state";

/**
 * Migration 0081 — mağazanın özel desenleri (store_patterns).
 *
 * - Yükleme: görsel store-branding kovasına (`stores/{storeId}/branding/
 *   patterns/{yeni-id}.{uzantı}`), yeni kayıt sıranın sonuna. Kova yazma
 *   RLS'i admin olduğu için yükleme requireStoreAdminAccess.
 * - Ad / sıra / aktif-pasif: store_editor+ (RLS store_patterns_update_editor_tier).
 * - Silme yok: geçmiş siparişler desen kimliğine bağlı; desen pasif yapılır.
 *   Pasif desen vitrinde çıkmaz ve sunucu yeni siparişte reddeder.
 */

const NAME_MAX = 80;

function readName(formData: FormData): string | null {
  const name = String(formData.get("name") ?? "").trim();
  return name && name.length <= NAME_MAX ? name : null;
}

function revalidatePatterns(customerId: string, storeId: string) {
  revalidatePath(`/dashboard/customers/${customerId}/stores/${storeId}/patterns`);
  revalidateTag(storeProductsTag(storeId), "max");
}

export async function createPatternAction(
  customerId: string,
  storeId: string,
  _prevState: PatternFormState,
  formData: FormData,
): Promise<PatternFormState> {
  const { user } = await requireStoreAdminAccess(storeId, customerId);

  const name = readName(formData);
  if (!name) return { error: `Desen adı zorunlu (en fazla ${NAME_MAX} karakter).` };
  const file = formData.get("imageFile");
  if (!(file instanceof File) || file.size === 0) return { error: "Bir görsel seçin." };

  const patternId = randomUUID();
  const upload = await uploadStoreBrandingAsset({ storeId, assetType: `patterns/${patternId}`, file });
  if (upload.error || !upload.publicUrl) return { error: upload.error ?? "Yükleme başarısız." };

  const supabase = await createSupabaseServerClient();
  const { data: last } = await supabase
    .from("store_patterns")
    .select("sort_order")
    .eq("store_id", storeId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("store_patterns").insert({
    id: patternId,
    store_id: storeId,
    name,
    image_url: upload.publicUrl,
    thumb_url: null,
    sort_order: (last?.sort_order ?? 0) + 1,
  });
  if (error) return { error: `Kaydedilemedi: ${error.message}` };

  await logAuditEvent({ userId: user.id, customerId, action: "store_pattern.create", entityType: "store_pattern", entityId: patternId, metadata: { name } });
  revalidatePatterns(customerId, storeId);
  return { error: null, savedAt: Date.now() };
}

export async function updatePatternAction(
  customerId: string,
  storeId: string,
  patternId: string,
  _prevState: PatternFormState,
  formData: FormData,
): Promise<PatternFormState> {
  const { user } = await requireStoreEditorAccess(storeId, customerId);

  const name = readName(formData);
  if (!name) return { error: `Desen adı zorunlu (en fazla ${NAME_MAX} karakter).` };
  const sortOrder = Number.parseInt(String(formData.get("sortOrder") ?? "0"), 10);
  if (!Number.isFinite(sortOrder) || sortOrder < 0 || sortOrder > 9999) return { error: "Sıra 0 ile 9999 arasında olmalı." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("store_patterns")
    .update({ name, sort_order: sortOrder })
    .eq("id", patternId)
    .eq("store_id", storeId)
    .select("id")
    .maybeSingle();
  if (error) return { error: `Kaydedilemedi: ${error.message}` };
  if (!data) return { error: "Desen bulunamadı." };

  await logAuditEvent({ userId: user.id, customerId, action: "store_pattern.update", entityType: "store_pattern", entityId: patternId, metadata: { name, sortOrder } });
  revalidatePatterns(customerId, storeId);
  return { error: null, savedAt: Date.now() };
}

export async function setPatternActiveAction(customerId: string, storeId: string, patternId: string, isActive: boolean): Promise<void> {
  const { user } = await requireStoreEditorAccess(storeId, customerId);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("store_patterns").update({ is_active: isActive }).eq("id", patternId).eq("store_id", storeId);
  if (error) {
    console.error("[dashboard/patterns] is_active update failed:", error.message);
    return;
  }
  await logAuditEvent({ userId: user.id, customerId, action: "store_pattern.update", entityType: "store_pattern", entityId: patternId, metadata: { isActive } });
  revalidatePatterns(customerId, storeId);
}
