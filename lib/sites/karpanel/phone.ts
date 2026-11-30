import "server-only";
import { createHash } from "node:crypto";

/**
 * [karpanel] Red Kalkanı telefon normalizasyonu + hash'i.
 * Ham telefon numarası HİÇBİR ZAMAN risk havuzuna yazılmaz; yalnız
 * SHA-256 hash'i saklanır (risk_pool.phone_hash, 64 hex). Aynı numaranın
 * her mağazada aynı hash'e düşmesi için normalizasyon sabittir:
 * rakam dışı atılır, baştaki 0 kaldırılır, TR için 90 öneki eklenir.
 */

export function normalizeKarpanelPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 12 && digits.startsWith("90")) return digits;
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10 && digits.startsWith("5")) return `90${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return digits; // sabit hat / yurt dışı: olduğu gibi
  return null;
}

export function karpanelPhoneHash(raw: string): string | null {
  const normalized = normalizeKarpanelPhone(raw);
  if (!normalized) return null;
  return createHash("sha256").update(`karpanel:${normalized}`).digest("hex");
}
