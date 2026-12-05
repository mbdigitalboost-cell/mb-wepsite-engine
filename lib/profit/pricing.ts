/**
 * Satış fiyatı / kâr motoru — markasız, hiçbir sitenin adını bilmez.
 *
 * İki yönlü çalışır:
 *   - Fiyat verilir  → kâr, marj, markup, ödenecek KDV çıkar.
 *   - Hedef verilir  → o hedefi tutturan satış fiyatı çıkar.
 *
 * Çözüm tahminle değil, kapalı formülle bulunur: vergi öncesi kâr satış
 * fiyatına göre DOĞRUSALDIR (pre = a·P + b). a ve b'yi iki noktadan okuyup
 * denklemi tersine çeviriyoruz; böylece döngüyle yaklaşmaya gerek kalmıyor
 * ve sonuç kuruşu kuruşuna tutuyor.
 *
 * Türkiye'ye özgü üç şey modelin içinde:
 *   - KDV: satışın KDV'si tahsilattır, gider değil. Alışın ve giderlerin
 *     KDV'si indirilir; ödenecek KDV = tahsil edilen − indirilecek.
 *   - E-ticaret stopajı: ödeme kuruluşu KDV hariç satıştan peşin keser.
 *     Gider DEĞİLDİR (gelir vergisinden mahsup edilir), o yüzden net kârdan
 *     düşülmez; ayrı bir nakit kalemi olarak gösterilir.
 *   - Gelir vergisi: yıllık kâr dilimi üzerinden tahmini.
 */

export type BuyVatMode = "haric" | "dahil" | "dahilNo";

export interface ToggledAmount {
  on: boolean;
  /** Tutar ya da oran. */
  value: number;
  /** İkinci alan (ödeme komisyonunda işlem başı ücret, sabit giderde aylık adet). */
  extra?: number;
  /** Bu giderin KDV oranı (%). */
  vatPct?: number;
}

export interface PricingInput {
  /** Alış fiyatı (buyVatMode'a göre KDV dahil ya da hariç). */
  buyPrice: number;
  buyVatMode: BuyVatMode;
  /** Alış KDV oranı (%). */
  buyVatPct: number;
  /** Satış KDV oranı (%). */
  sellVatPct: number;

  /** Ödeme komisyonu: value = oran (%), extra = işlem başı ücret (₺). */
  payment: ToggledAmount;
  /** Kargo: value = sipariş başı tutar (₺, KDV dahil). */
  shipping: ToggledAmount;
  /** Paketleme: value = sipariş başı tutar (₺, KDV dahil). */
  packaging: ToggledAmount;
  /** Reklam: value = satış tutarının yüzdesi. */
  ads: ToggledAmount;
  /** İade/iptal payı: value = KDV hariç satışın yüzdesi. KDV'si yok. */
  returns: ToggledAmount;
  /** Sabit giderler: value = aylık gider (₺), extra = aylık satış adedi. */
  overhead: ToggledAmount;
  /** E-ticaret stopajı: value = oran (%). */
  withholding: ToggledAmount;
  /** Gelir vergisi: value = dilim oranı (%). */
  incomeTax: ToggledAmount;
}

export interface ExpenseLine {
  key: string;
  label: string;
  /** KDV hariç gider. */
  net: number;
  /** İndirilecek KDV. */
  vat: number;
}

export interface PricingResult {
  /** Satış fiyatı, KDV dahil. */
  price: number;
  /** KDV hariç satış. */
  netSales: number;
  salesVat: number;
  /** Ürün maliyeti, KDV hariç. */
  productCost: number;
  productVat: number;
  lines: ExpenseLine[];
  expenseNet: number;
  expenseVat: number;
  /** Vergi öncesi kâr. */
  preTax: number;
  incomeTax: number;
  /** Net kâr (stopaj düşülmez; o mahsup edilir). */
  net: number;
  withholding: number;
  deductibleVat: number;
  payableVat: number;
  /** Net kâr / KDV hariç satış. */
  margin: number;
  /** Net kâr / ürün maliyeti. */
  markup: number;
}

export type TargetType = "net" | "marj" | "markup";
export type RoundMode = "none" | "tam" | "90" | "99";

const pct = (value: number) => (Number.isFinite(value) ? value : 0) / 100;
const safe = (value: number) => (Number.isFinite(value) ? value : 0);

const LABELS: Record<string, string> = {
  payment: "Ödeme komisyonu",
  shipping: "Kargo",
  packaging: "Paketleme",
  ads: "Reklam",
  overhead: "Sabit gider payı",
  returns: "İade / iptal payı",
};

/** Verilen satış fiyatında bütün kalemleri hesaplar. */
export function calcAtPrice(input: PricingInput, price: number): PricingResult {
  const s = pct(input.sellVatPct);
  const b = pct(input.buyVatPct);
  const P = safe(price);
  const netSales = P / (1 + s);
  const salesVat = P - netSales;

  let productCost: number;
  let productVat: number;
  if (input.buyVatMode === "haric") {
    productCost = safe(input.buyPrice);
    productVat = productCost * b;
  } else if (input.buyVatMode === "dahil") {
    productCost = safe(input.buyPrice) / (1 + b);
    productVat = safe(input.buyPrice) - productCost;
  } else {
    // KDV dahil ama indirilemez (ör. vergi mükellefi olmayandan alım):
    // KDV maliyetin parçasıdır, indirilecek KDV yazılmaz.
    productCost = safe(input.buyPrice);
    productVat = 0;
  }

  const lines: ExpenseLine[] = [];
  let expenseNet = 0;
  let expenseVat = 0;
  const addGross = (key: string, gross: number, vatPct: number | undefined) => {
    const k = pct(vatPct ?? 0);
    const net = gross / (1 + k);
    const vat = gross - net;
    lines.push({ key, label: LABELS[key] ?? key, net, vat });
    expenseNet += net;
    expenseVat += vat;
  };

  if (input.payment.on) {
    addGross("payment", P * pct(input.payment.value) + safe(input.payment.extra ?? 0), input.payment.vatPct);
  }
  if (input.shipping.on) addGross("shipping", safe(input.shipping.value), input.shipping.vatPct);
  if (input.packaging.on) addGross("packaging", safe(input.packaging.value), input.packaging.vatPct);
  if (input.ads.on) addGross("ads", P * pct(input.ads.value), input.ads.vatPct);
  if (input.overhead.on && safe(input.overhead.extra ?? 0) > 0) {
    addGross("overhead", safe(input.overhead.value) / safe(input.overhead.extra ?? 1), input.overhead.vatPct);
  }
  if (input.returns.on) {
    // İade kaybının KDV'si yoktur: satış gerçekleşmediği için tahsil edilen
    // KDV de geri gider, indirilecek KDV doğmaz.
    const net = netSales * pct(input.returns.value);
    lines.push({ key: "returns", label: LABELS.returns, net, vat: 0 });
    expenseNet += net;
  }

  const preTax = netSales - productCost - expenseNet;
  const taxRate = input.incomeTax.on ? pct(input.incomeTax.value) : 0;
  const incomeTax = preTax > 0 ? preTax * taxRate : 0;
  const net = preTax - incomeTax;
  const withholding = input.withholding.on ? netSales * pct(input.withholding.value) : 0;
  const deductibleVat = productVat + expenseVat;

  return {
    price: P,
    netSales,
    salesVat,
    productCost,
    productVat,
    lines,
    expenseNet,
    expenseVat,
    preTax,
    incomeTax,
    net,
    withholding,
    deductibleVat,
    payableVat: salesVat - deductibleVat,
    margin: netSales > 0 ? net / netSales : 0,
    markup: productCost > 0 ? net / productCost : 0,
  };
}

/**
 * Vergi öncesi kâr satış fiyatına göre doğrusaldır: pre = a·P + b.
 * İki noktadan katsayıları okur.
 */
function linear(input: PricingInput): { a: number; b: number } {
  const atZero = calcAtPrice(input, 0).preTax;
  const atOne = calcAtPrice(input, 1).preTax;
  return { a: atOne - atZero, b: atZero };
}

/** Kârın sıfırlandığı satış fiyatı; giderler fiyatı yutuyorsa null. */
export function breakEvenPrice(input: PricingInput): number | null {
  const { a, b } = linear(input);
  if (a <= 0) return null;
  const price = -b / a;
  return price > 0 ? price : null;
}

/** Hedefi tutturan satış fiyatı (KDV dahil); ulaşılamıyorsa null. */
export function solvePrice(input: PricingInput, type: TargetType, value: number): number | null {
  const { a, b } = linear(input);
  const taxRate = input.incomeTax.on ? pct(input.incomeTax.value) : 0;
  const s = pct(input.sellVatPct);

  if (type === "marj") {
    // net/S = m  →  (1−t)(aP+b) = m·P/(1+s)
    const m = pct(value);
    const den = (1 - taxRate) * a - m / (1 + s);
    if (den <= 0) return null; // hedef marj giderlerin izin verdiğinden yüksek
    const price = (-(1 - taxRate) * b) / den;
    return price > 0 ? price : null;
  }

  const productCost = calcAtPrice(input, 0).productCost;
  const targetNet = type === "net" ? value : pct(value) * productCost;
  const targetPre = targetNet > 0 && taxRate < 1 ? targetNet / (1 - taxRate) : targetNet;
  if (a <= 0) return null;
  const price = (targetPre - b) / a;
  return price > 0 ? price : null;
}

/** Fiyatı satışa uygun biçime yuvarlar (hep yukarı — aşağı yuvarlamak hedefi bozar). */
export function roundPrice(price: number, mode: RoundMode): number {
  const eps = 1e-9;
  if (mode === "tam") return Math.ceil(price - eps);
  if (mode === "90" || mode === "99") {
    const end = mode === "90" ? 0.9 : 0.99;
    const floor = Math.floor(price);
    let candidate = floor + end;
    if (candidate < price - eps) candidate = floor + 1 + end;
    return Math.round(candidate * 100) / 100;
  }
  return Math.ceil(price * 100 - eps) / 100;
}

/**
 * Sipariş başına en fazla ne kadar reklam harcanabilir (reklam ekranındaki
 * gibi KDV DAHİL, yani Meta'ya ödenen tutar).
 *
 * Tavan, VERGİ ÖNCESİ kârdan okunur: reklam gider yazıldığı için matrahı da
 * düşürür. Vergi sonrası net kârı tavan sanmak tavanı olduğundan düşük
 * gösterir ve kârlı reklamı gereksiz yere kestirir.
 *
 * KDV'si indirilebildiği için tavan (1 + reklam KDV oranı) ile çarpılır.
 */
export function adCeiling(
  input: PricingInput,
  price: number,
): { maxPerOrder: number; breakEvenRoas: number | null } {
  const withoutAds = calcAtPrice({ ...input, ads: { ...input.ads, on: false } }, price);
  const vat = pct(input.ads.vatPct ?? 0);
  const maxPerOrder = withoutAds.preTax * (1 + vat);
  return {
    maxPerOrder,
    breakEvenRoas: maxPerOrder > 0 ? price / maxPerOrder : null,
  };
}

/** Türkçe sayı girdisini okur: "1.234,56" ve "1234.56" ikisini de kabul eder. */
export function parseNumber(raw: string | number | null | undefined): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (raw === null || raw === undefined) return null;
  let text = String(raw).trim().replace(/\s/g, "");
  if (text === "") return null;
  if (text.includes(".") && text.includes(",")) text = text.replace(/\./g, "").replace(",", ".");
  else text = text.replace(",", ".");
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}
