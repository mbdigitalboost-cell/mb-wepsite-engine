/**
 * Vitrin V2 — WhatsApp yaz butonu için saf yardımcılar (test edilebilir).
 * Numara mağazanın kendi profilinden gelir (admin → Mağaza → Profil → WhatsApp,
 * store_profiles.social_links.whatsapp); kodda hiçbir mağazanın numarası yoktur.
 */

/**
 * Profildeki serbest biçimli numarayı wa.me biçimine (ülke kodlu, yalnız rakam) çevirir.
 * "0537 322 26 46" → "905373222646"; "+90 537…" / "90537…" aynen; "537…" (10 hane) → "90537…".
 * wa.me bağlantısı girilmişse içindeki numara alınır. Geçersizse null (buton çıkmaz).
 */
export function whatsappNumberFromProfile(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;
  const waMatch = raw.match(/wa\.me\/(\+?\d+)/i) ?? raw.match(/[?&]phone=(\+?\d+)/i);
  let digits = (waMatch ? waMatch[1] : raw).replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = `90${digits.slice(1)}`;
  else if (digits.length === 10 && digits.startsWith("5")) digits = `90${digits}`;
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

export function whatsappLink(number: string, text: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** Varsayılan mesaj: "Merhaba, <alan adı> üzerinden yazıyorum." (alan adı sitenin kendi adresinden). */
export function whatsappDefaultMessage(siteHost: string): string {
  return `Merhaba, ${siteHost} üzerinden yazıyorum.`;
}

export function whatsappProductMessage(productName: string, productUrl: string): string {
  return `Merhaba, şu ürün hakkında bilgi almak istiyorum: ${productName} ${productUrl}`;
}

/** "https://www.ornek.com" → "ornek.com". */
export function siteHostFromOrigin(origin: string): string {
  try {
    return new URL(origin).host.replace(/^www\./, "");
  } catch {
    return origin;
  }
}
