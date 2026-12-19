"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import { logAuditEvent } from "@/lib/auth/audit-log";
import { createKibrisfileAdminClient, PRICE_SERVICES } from "./kibrisfile-db";

export interface ActionState {
  error?: string;
  ok?: string;
}

function num(v: FormDataEntryValue | null): number {
  const n = Number(String(v ?? "").replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
}

/** Fiyat tablosunu kaydeder. Site en geç 1 dakika içinde yeni fiyatları gösterir. */
export async function savePricesAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireAdmin();
  const rows = [];
  for (const s of PRICE_SERVICES) {
    const price = num(form.get(`price_${s.slug}`));
    const minimum = num(form.get(`min_${s.slug}`) || "0");
    if (!(price >= 0) || price > 100000) return { error: `${s.name}: m² fiyatı 0 ile 100.000 arasında bir sayı olmalı.` };
    if (!(minimum >= 0) || minimum > 1000000) return { error: `${s.name}: en düşük tutar geçerli bir sayı olmalı.` };
    rows.push({
      slug: s.slug,
      price_per_m2: Math.round(price * 100) / 100,
      minimum_total: Math.round(minimum * 100) / 100,
      active: form.get(`active_${s.slug}`) === "on" && price > 0,
      updated_at: new Date().toISOString(),
    });
  }
  const spreadPct = num(form.get("spread") || "10");
  if (!(spreadPct >= 0) || spreadPct > 50) return { error: "Fiyat aralığı payı %0 ile %50 arasında olmalı." };
  const note = String(form.get("note") ?? "").trim().slice(0, 500);

  const db = createKibrisfileAdminClient();
  const { error } = await db.from("kibrisfile_prices").upsert(rows, { onConflict: "slug" });
  if (error) return { error: `Fiyatlar kaydedilemedi: ${error.message}` };
  const settings = [
    { key: "spread", value: String(spreadPct / 100), updated_at: new Date().toISOString() },
    { key: "note", value: note, updated_at: new Date().toISOString() },
  ];
  const { error: sErr } = await db.from("kibrisfile_settings").upsert(settings, { onConflict: "key" });
  if (sErr) return { error: `Ayarlar kaydedilemedi: ${sErr.message}` };

  await logAuditEvent({ userId: user.id, customerId: null, action: "kibrisfile.prices.save", entityType: "kibrisfile", entityId: "prices", metadata: { rows: rows.length } });
  revalidatePath("/dashboard/kibrisfile");
  return { ok: "Fiyatlar kaydedildi. Site en geç 1 dakika içinde güncellenir." };
}

export async function setRequestStatusAction(id: string, status: "yeni" | "arandi" | "kapandi"): Promise<void> {
  const { user } = await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["yeni", "arandi", "kapandi"].includes(status)) return;
  const db = createKibrisfileAdminClient();
  await db.from("kibrisfile_quote_requests").update({ status }).eq("id", id);
  await logAuditEvent({ userId: user.id, customerId: null, action: "kibrisfile.request.status", entityType: "kibrisfile_quote_request", entityId: id, metadata: { status } });
  revalidatePath("/dashboard/kibrisfile");
}
