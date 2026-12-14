/**
 * Vitrin V4 B.1 — KALICI ÜRÜN GÖRSELİ ADRESİ (saf; tests/product-gallery.test.ts).
 *
 * Görseller artık 1 saatlik imzalı Supabase adresiyle değil, mağazanın kendi
 * alan adındaki kalıcı bir adresle sunulur:
 *
 *   /gorsel/urun/<imageId>/<urun-slug>[-<renk>]
 *
 * Rota: app/store/[storeSlug]/gorsel/urun/[imageId]/[fileName]/route.ts
 * (yalnız aynı mağazanın yayındaki ürününün görseli; yıllık immutable önbellek).
 *
 * Dosya adında UZANTI YOK: proxy.ts matcher'ı `.webp/.jpg/...` ile biten
 * yolları atlar (statik dosya varsayar), uzantılı adres temiz alan adında iç
 * rotaya rewrite edilemezdi. İçerik türünü yanıtın Content-Type'ı söyler.
 * Dosya adı yalnız okunabilirlik/SEO içindir; rota onu doğrulamaz, görseli
 * yalnız imageId belirler.
 */

export const PRODUCT_IMAGE_ROUTE_PREFIX = "/gorsel/urun";

const TURKISH_MAP: Record<string, string> = {
  ç: "c", Ç: "c", ğ: "g", Ğ: "g", ı: "i", I: "i", İ: "i", ö: "o", Ö: "o", ş: "s", Ş: "s", ü: "u", Ü: "u",
};

/** "Çöl Deseni" → "col-deseni". Boş sonuç → "". */
export function slugifyImageLabel(value: string): string {
  return value
    .split("")
    .map((char) => TURKISH_MAP[char] ?? char)
    .join("")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Dosya adı: ürün slug'ı (+ renk). Hiçbiri yoksa "gorsel". */
export function productImageFileName(productSlug: string, label?: string | null): string {
  const parts = [slugifyImageLabel(productSlug), label ? slugifyImageLabel(label) : ""].filter(Boolean);
  return parts.length > 0 ? parts.join("-") : "gorsel";
}

/** `base`: storeBase(storeSlug) ("" ya da "/store/<slug>"). */
export function productImagePath(base: string, imageId: string, fileName: string): string {
  return `${base}${PRODUCT_IMAGE_ROUTE_PREFIX}/${encodeURIComponent(imageId)}/${encodeURIComponent(fileName)}`;
}

/** Mutlak adres (JSON-LD, sitemap). `origin` sonda "/" olmadan. */
export function absoluteProductImageUrl(origin: string, path: string): string {
  return path.startsWith("http") ? path : `${origin.replace(/\/+$/, "")}${path}`;
}
