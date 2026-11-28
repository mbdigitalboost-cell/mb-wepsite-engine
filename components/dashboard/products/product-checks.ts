/**
 * Admin Yenileme Faz 3 — ÜRÜN KONTROLLERİ (saf): barkod (GTIN) kontrol hanesi,
 * "eksik bilgili ürün" kuralları ve düzenleme sayfasındaki "Hazır mı?" listesi.
 *
 * Bunlar yalnız UYARIDIR: hiçbiri kaydetmeyi engellemez, hiçbir değeri
 * değiştirmez. Maddeler yalnız veriden hesaplanır; metin uydurulmaz.
 */

export type GtinStatus = "missing" | "valid" | "invalid";

const GTIN_LENGTHS = new Set([8, 12, 13, 14]);

/**
 * Barkodun GS1 kontrol hanesi tutuyor mu? Boş değer "geçersiz" değil "yok"tur
 * (barkod zorunlu değil). Rakam dışı karakter ya da 8/12/13/14 dışında uzunluk
 * geçersizdir. Kontrol hanesi: son hane hariç, SAĞDAN başlayarak 3-1-3-1…
 * ağırlıklarla toplanır; (10 − toplam mod 10) mod 10 son haneye eşit olmalıdır.
 */
export function gtinStatus(code: string | null | undefined): GtinStatus {
  const value = (code ?? "").trim();
  if (!value) return "missing";
  if (!/^\d+$/.test(value) || !GTIN_LENGTHS.has(value.length)) return "invalid";
  let sum = 0;
  for (let index = value.length - 2, weight = 3; index >= 0; index -= 1, weight = weight === 3 ? 1 : 3) {
    sum += Number(value[index]) * weight;
  }
  return (10 - (sum % 10)) % 10 === Number(value[value.length - 1]) ? "valid" : "invalid";
}

export type ProductIssue = "no-image" | "no-description" | "invalid-barcode" | "no-price";

export interface ProductCheckInput {
  imageCount: number;
  description: string | null;
  shortDescription: string | null;
  barcode: string | null;
  price: number;
}

export const PRODUCT_ISSUE_LABELS: Record<ProductIssue, string> = {
  "no-image": "Görsel yok",
  "no-description": "Açıklama yok",
  "invalid-barcode": "Barkod geçersiz",
  "no-price": "Fiyat girilmemiş",
};

function hasDescription(product: Pick<ProductCheckInput, "description" | "shortDescription">): boolean {
  return Boolean(product.description?.trim() || product.shortDescription?.trim());
}

/** Ürünün eksikleri (sıra sabit). Barkodun hiç olmaması eksik sayılmaz. */
export function productIssues(product: ProductCheckInput): ProductIssue[] {
  const issues: ProductIssue[] = [];
  if (product.imageCount <= 0) issues.push("no-image");
  if (!hasDescription(product)) issues.push("no-description");
  if (gtinStatus(product.barcode) === "invalid") issues.push("invalid-barcode");
  if (!(Number(product.price) > 0)) issues.push("no-price");
  return issues;
}

export interface ReadinessItem {
  key: string;
  label: string;
  ok: boolean;
  hint: string | null;
}

/** Düzenleme sayfasındaki "Hazır mı?" listesi (sıra ve etiketler sabit). */
export function productReadiness(product: ProductCheckInput & { isActive: boolean; hasVariantsWithoutStock: boolean }): ReadinessItem[] {
  const gtin = gtinStatus(product.barcode);
  return [
    { key: "image", label: "Görsel var", ok: product.imageCount > 0, hint: null },
    { key: "description", label: "Açıklama var", ok: hasDescription(product), hint: null },
    { key: "price", label: "Fiyat girildi", ok: Number(product.price) > 0, hint: null },
    {
      key: "barcode",
      label: "Barkod geçerli",
      ok: gtin !== "invalid",
      hint: gtin === "missing" ? "Barkod girilmemiş (zorunlu değil)" : gtin === "invalid" ? "Kontrol hanesi tutmuyor; Google Alışveriş'te hata verir." : null,
    },
    { key: "variant-stock", label: "Renklerin stoğu var", ok: !product.hasVariantsWithoutStock, hint: product.hasVariantsWithoutStock ? "Stoğu 0 olan aktif renk var." : null },
    { key: "active", label: "Yayında", ok: product.isActive, hint: product.isActive ? null : "Taslak — sitede görünmüyor." },
  ];
}

/** Uyarı kutusu için kısa özet: en sık görülen iki sorun, sayılarıyla ("1 barkod geçersiz, 2 görsel yok"). */
export function summarizeIssues(issueLists: readonly (readonly ProductIssue[])[]): string {
  const counts = new Map<ProductIssue, number>();
  for (const issues of issueLists) for (const issue of issues) counts.set(issue, (counts.get(issue) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([issue, count]) => `${count} ${PRODUCT_ISSUE_LABELS[issue].toLocaleLowerCase("tr-TR")}`)
    .join(", ");
}
