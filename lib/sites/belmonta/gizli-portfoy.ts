import { createHmac, timingSafeEqual } from "node:crypto";

/* [belmonta] Gizli portföy erişim kodu — YALNIZ SUNUCUDA çalışır.
   Kod, Vercel env'inde (GIZLI_PORTFOY_KODU) durur; kodda ya da istemci paketinde yer almaz.
   Doğru kod girilince koda BAĞLI bir çerez verilir: kod değişince eski çerezler geçersiz olur.
   Env yoksa ya da çok kısaysa gizli portföy herkese KAPALIDIR (açık bırakmaz). */

export const GIZLI_COOKIE = "blm_gp";
/** Çerez ömrü: kodun haftalık yenilenmesiyle uyumlu üst sınır. */
export const GIZLI_COOKIE_MAX_AGE = 7 * 24 * 60 * 60;

/** Yazım toleransı: büyük/küçük harf, boşluk ve tire yok sayılır (ABCD-1234 = abcd 1234). */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function configuredCode(): string | null {
  const raw = process.env.GIZLI_PORTFOY_KODU;
  if (!raw) return null;
  const code = normalizeCode(raw);
  return code.length >= 6 ? code : null;
}

/** Koddan türetilen çerez değeri; kod değişince değişir, koda geri dönüştürülemez (HMAC). */
function tokenFor(code: string): string {
  return createHmac("sha256", code).update("belmonta-gizli-portfoy-v1").digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Girilen kod doğruysa çerez değerini, değilse null döndürür. */
export function tokenIfCodeValid(input: string): string | null {
  const code = configuredCode();
  if (!code) return null;
  return safeEqual(normalizeCode(input), code) ? tokenFor(code) : null;
}

/** Çerezdeki değer GÜNCEL koda aitse true. */
export function isUnlocked(cookieValue: string | undefined): boolean {
  const code = configuredCode();
  if (!code || !cookieValue) return false;
  return safeEqual(cookieValue, tokenFor(code));
}

/* Yanlış deneme sınırı (en iyi çaba: sunucusuz ortamda her örnek kendi sayacını tutar;
   asıl koruma kodun uzunluğu ve rastgeleliğidir). */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;
const fails = new Map<string, { n: number; first: number }>();

export function isBlocked(key: string, now = Date.now()): boolean {
  const e = fails.get(key);
  if (!e) return false;
  if (now - e.first > WINDOW_MS) {
    fails.delete(key);
    return false;
  }
  return e.n >= MAX_FAILS;
}

export function recordFail(key: string, now = Date.now()): void {
  const e = fails.get(key);
  if (!e || now - e.first > WINDOW_MS) fails.set(key, { n: 1, first: now });
  else e.n += 1;
  if (fails.size > 5000) fails.clear();
}

export function clearFails(key: string): void {
  fails.delete(key);
}
