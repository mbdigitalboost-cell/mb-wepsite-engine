"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createKarpanelDataClient, loadKarpanelSession } from "@/lib/sites/karpanel/auth";
import { karpanelPhoneHash } from "@/lib/sites/karpanel/phone";
import type { PanelFormState } from "../form-state";
import type { RiskQueryState } from "./form-state";

/**
 * [karpanel] Red Kalkanı — ortak risk havuzu.
 * Havuza yalnız SHA-256 telefon hash'i yazılır (risk_pool insert-only RLS;
 * ham tablo kimseye okutulmaz). Sorgu security-definer karpanel.risk_count()
 * ile yapılır: hash kaç FARKLI mağazada işaretli, sadece sayı döner.
 */

async function requireTenant() {
  const session = await loadKarpanelSession();
  if (!session || !session.tenant || session.lock || session.mustChangePassword) return null;
  return { tenantId: session.tenant.id };
}

const phoneSchema = z.string().trim().min(7, "Telefon numarası gir.").max(24);

export async function riskQueryAction(_prev: RiskQueryState, formData: FormData): Promise<RiskQueryState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", phone: null, count: null };
  const parsed = phoneSchema.safeParse(formData.get("phone"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz numara.", phone: null, count: null };
  const hash = karpanelPhoneHash(parsed.data);
  if (!hash) return { error: "Numara anlaşılamadı — rakamlarıyla tekrar dene (05xx…).", phone: null, count: null };

  const kp = await createKarpanelDataClient();
  const { data, error } = await kp.rpc("risk_count", { p_phone_hash: hash });
  if (error) return { error: error.message, phone: null, count: null };
  return { error: null, phone: parsed.data, count: Number(data ?? 0) };
}

const REASONS = ["İade/red", "Ulaşılamadı", "Sahte sipariş"] as const;

export async function addRiskEntryAction(_prev: PanelFormState, formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };
  const parsedPhone = phoneSchema.safeParse(formData.get("phone"));
  const reason = REASONS.find((candidate) => candidate === formData.get("reason")) ?? "İade/red";
  if (!parsedPhone.success) return { error: "Telefon numarası gir.", success: null };
  const hash = karpanelPhoneHash(parsedPhone.data);
  if (!hash) return { error: "Numara anlaşılamadı — rakamlarıyla tekrar dene.", success: null };

  const kp = await createKarpanelDataClient();
  const { error } = await kp
    .from("risk_pool")
    .upsert({ tenant_id: ctx.tenantId, phone_hash: hash, reason }, { onConflict: "tenant_id,phone_hash", ignoreDuplicates: true });
  if (error) return { error: error.message, success: null };
  revalidatePath("/panel/red-kalkani");
  return { error: null, success: "Havuza işlendi (yalnız şifrelenmiş izi saklanır)." };
}

export async function syncRiskFromOrdersAction(_prev: PanelFormState, _formData: FormData): Promise<PanelFormState> {
  const ctx = await requireTenant();
  if (!ctx) return { error: "Oturum bulunamadı.", success: null };

  const kp = await createKarpanelDataClient();
  const { data: orders, error: readError } = await kp
    .from("orders")
    .select("phone, status, cod_confirmation")
    .eq("tenant_id", ctx.tenantId)
    .not("phone", "is", null)
    .or("status.eq.İade,cod_confirmation.eq.Ulaşılamadı")
    .limit(2000);
  if (readError) return { error: readError.message, success: null };

  const rows = new Map<string, (typeof REASONS)[number]>();
  for (const order of orders ?? []) {
    const hash = order.phone ? karpanelPhoneHash(order.phone) : null;
    if (!hash) continue;
    // İade önceliklidir; aynı numara iki sebeple geçiyorsa İade/red yazılır.
    if (order.status === "İade" || !rows.has(hash)) {
      rows.set(hash, order.status === "İade" ? "İade/red" : "Ulaşılamadı");
    }
  }
  if (rows.size === 0) return { error: null, success: "İşlenecek riskli sipariş yok (İade ya da KÖ Ulaşılamadı + telefonlu)." };

  const { error } = await kp.from("risk_pool").upsert(
    [...rows.entries()].map(([phone_hash, reason]) => ({ tenant_id: ctx.tenantId, phone_hash, reason })),
    { onConflict: "tenant_id,phone_hash", ignoreDuplicates: true },
  );
  if (error) return { error: error.message, success: null };
  revalidatePath("/panel/red-kalkani");
  return { error: null, success: `${rows.size} numara havuza işlendi (zaten işli olanlar atlandı).` };
}
