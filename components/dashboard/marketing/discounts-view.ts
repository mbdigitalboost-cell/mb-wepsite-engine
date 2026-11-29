/**
 * Admin Yenileme Faz 6 — İNDİRİMLER EKRANININ SAF MODELİ (React, Supabase ve
 * `@/` yok; `node --test` ile test edilir).
 *
 * Süre kararı ayrı bir tarih hesabı yapmaz: mağaza tarafının kullandığı
 * `isDiscountExpired` çağrılır, böylece admin "Süresi doldu" dediği indirim
 * sepette de geçmez.
 */

import { isDiscountExpired } from "../../../lib/commerce/discount-rules.ts";

export interface DiscountRowLike {
  is_active: boolean;
  expires_at: string | null;
  value_type: "percentage" | "fixed";
  value: number;
  discount_type: "code" | "auto";
  code: string | null;
}

export type DiscountState = "active" | "expired" | "inactive";

/** Önce pasiflik: kapatılmış bir indirim süresi dolmuş olsa da "Devre dışı" görünür. */
export function discountState(d: DiscountRowLike, now: Date): DiscountState {
  if (d.is_active === false) return "inactive";
  if (isDiscountExpired(d.expires_at, now)) return "expired";
  return "active";
}

export const DISCOUNT_STATE_LABELS: Record<DiscountState, string> = {
  active: "Aktif",
  expired: "Süresi doldu",
  inactive: "Devre dışı",
};

export function discountValueLabel(d: Pick<DiscountRowLike, "value_type" | "value">): string {
  if (d.value_type === "percentage") return `%${d.value}`;
  return `₺${Number(d.value).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;
}

/**
 * Formdan gelen `returnTo` yalnız bu mağazanın Aboneler ya da Pazarlama
 * sayfasına izin verir (açık yönlendirme koruması). Diğer her şey Aboneler'e düşer.
 */
export function safeReturnTo(base: string, raw: unknown): string {
  const fallback = `${base}/subscribers`;
  if (typeof raw !== "string") return fallback;
  const value = raw.trim();
  if (value.includes("..") || value.includes("\\") || value.includes("//") || value.includes("://")) return fallback;
  for (const page of [`${base}/subscribers`, `${base}/marketing`]) {
    if (value === page || value.startsWith(`${page}?`)) return value;
  }
  return fallback;
}

/** "sc:<uuid>" (kayıtlı müşteri) ya da "guest:<e-posta|telefon>" (misafir). */
export type RecipientValue = string;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE = /^[0-9+]+$/;

export function recipientToFormFields(
  v: RecipientValue,
): { targetKind: "registered" | "guest"; storeCustomerId: string; guestEmail: string; guestPhone: string } | null {
  if (v.startsWith("sc:")) {
    const id = v.slice(3);
    if (!UUID.test(id)) return null;
    return { targetKind: "registered", storeCustomerId: id, guestEmail: "", guestPhone: "" };
  }
  if (v.startsWith("guest:")) {
    const contact = v.slice(6);
    if (contact.includes("@")) return { targetKind: "guest", storeCustomerId: "", guestEmail: contact, guestPhone: "" };
    if (PHONE.test(contact)) return { targetKind: "guest", storeCustomerId: "", guestEmail: "", guestPhone: contact };
    return null;
  }
  return null;
}

export interface RecipientFormFields {
  targetKind: "registered" | "guest";
  storeCustomerId: string;
  guestEmail: string;
  guestPhone: string;
}

/**
 * Alıcı seçicideki bir satırın form alanları. Müşteriler sayfasındaki satır
 * içi formun gönderdiğiyle birebir aynıdır: kayıtlı üyede yalnız
 * storeCustomerId, misafirde e-posta VE telefon (ham haliyle). Gönderilemeyecek
 * satır için null döner (seçenek çizilmez).
 */
export function recipientFieldsForRow(row: {
  kind: "registered" | "guest";
  storeCustomerId: string | null;
  email: string | null;
  phone: string | null;
}): RecipientFormFields | null {
  if (row.kind === "registered") {
    return row.storeCustomerId ? { targetKind: "registered", storeCustomerId: row.storeCustomerId, guestEmail: "", guestPhone: "" } : null;
  }
  if (!row.email && !row.phone) return null;
  return { targetKind: "guest", storeCustomerId: "", guestEmail: row.email ?? "", guestPhone: row.phone ?? "" };
}
