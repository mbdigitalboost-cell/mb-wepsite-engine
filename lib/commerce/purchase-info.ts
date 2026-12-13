/**
 * Vitrin V1 — ürün sayfasındaki kargo / ödeme / iade kutularının veri
 * sözleşmesi (saf; istemci de içe alabilir). Sunucu tarafı:
 * lib/commerce/public/purchase-info.ts. Testler: tests/purchase-info.test.ts.
 */
export interface PurchaseInfo {
  /** Gerçekten kargo ücreti alınıyorsa; aksi hâlde null (kutu çıkmaz). */
  shipping: { fee: number; freeShippingThreshold: number | null } | null;
  payments: {
    /** iyzico kart ödemesi açık. */
    card: boolean;
    /** Mağaza Havale/EFT hesap bilgisi girmiş. */
    bankTransfer: boolean;
    /** Kapıda ödeme ödeme adımında sunuluyor. */
    cashOnDelivery: boolean;
    /** Kapıda ödeme hizmet bedeli (0 = yok). */
    codFee: number;
    /** Vitrin V2 — Havale/EFT indirimi yüzdesi (0 = yok; Havale bilgisi yoksa her zaman 0). */
    bankTransferDiscountPercent: number;
  };
  /** İade ve Cayma metni yayımlanmışsa; süre metinden okunamadıysa withdrawalDays null. */
  returns: { withdrawalDays: number | null } | null;
}

/**
 * Yayımlanmış (ayarlarla doldurulmuş) İade ve Cayma metninden cayma süresini
 * okur: "… 14 gün içinde … cayma …" ya da "cayma … 14 gün …". Markdown
 * vurguları (**, _) yok sayılır. Bulunamazsa null — süre uydurulmaz.
 */
export function extractWithdrawalDays(text: string): number | null {
  const plain = text.replace(/[*_`]/g, "").replace(/\s+/g, " ");
  const patterns = [/(\d{1,3}) ?gün içinde[^.]{0,160}?cayma/i, /cayma[^.]{0,160}?(\d{1,3}) ?gün/i];
  for (const pattern of patterns) {
    const match = plain.match(pattern);
    if (match) {
      const days = Number(match[1]);
      if (Number.isInteger(days) && days > 0 && days <= 365) return days;
    }
  }
  return null;
}

/** Ödeme kutusunun satırları (ödeme adımıyla aynı adlar). */
export function paymentMethodLabels(payments: PurchaseInfo["payments"], formatFee: (value: number) => string): string[] {
  const labels: string[] = [];
  if (payments.card) labels.push("Kredi / banka kartı (iyzico güvenli ödeme)");
  if (payments.bankTransfer) {
    const percent = payments.bankTransferDiscountPercent;
    labels.push(percent > 0 ? `Havale / EFT — %${percent.toLocaleString("tr-TR")} indirim` : "Havale / EFT");
  }
  if (payments.cashOnDelivery) labels.push(payments.codFee > 0 ? `Kapıda ödeme (+${formatFee(payments.codFee)} hizmet bedeli)` : "Kapıda ödeme");
  return labels;
}
