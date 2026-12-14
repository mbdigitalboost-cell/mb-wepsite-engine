/**
 * Faz 37 Kısım C2 — schema.org JSON-LD (saf; tests/seo.test.ts). Google
 * Rich Results biçimi: Product + Offer, BreadcrumbList, OnlineStore.
 * Yalnız GERÇEK veri: puan/yorum (aggregateRating/review) YOK — sistemde
 * değerlendirme yok, eklemek uydurma olur. Boş alanlar hiç yazılmaz.
 * Render: components/seo/json-ld.tsx (tek, XSS'e karşı kaçışlı bileşen).
 * (Petra'nın lib/seo/structured-data.ts dosyasından ayrı; ona dokunulmadı.)
 */

type Json = Record<string, unknown>;

function compact<T extends Json>(object: T): T {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== null && value !== undefined && value !== "" && !(Array.isArray(value) && value.length === 0))) as T;
}

/**
 * GS1 kontrol hanesi (GTIN-8/12/13/14): sağdan sola 3,1,3,1… ağırlıklarla.
 * Vitrin V4 B.2 — geçersiz barkod gtin olarak ASLA gönderilmez (Merchant
 * Center geçersiz GTIN'i ürün düzeyinde hata sayar).
 */
export function isValidGtin(digits: string): boolean {
  if (!/^\d+$/.test(digits) || ![8, 12, 13, 14].includes(digits.length)) return false;
  const body = digits.slice(0, -1);
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const digit = Number(body[body.length - 1 - i]);
    sum += digit * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

export function gtinField(barcode: string | null | undefined): Json {
  const digits = (barcode ?? "").trim();
  if (!isValidGtin(digits)) return {};
  if (digits.length === 8) return { gtin8: digits };
  if (digits.length === 12) return { gtin12: digits };
  if (digits.length === 13) return { gtin13: digits };
  return { gtin14: digits };
}

/** Ürün açıklamasını düz metne çevirir ("- " madde işaretleri ve fazla boşluk kalkar). */
export function plainTextDescription(text: string | null | undefined): string | null {
  const plain = (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*•]\s+/, "").trim())
    .filter(Boolean)
    .join(" ")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain || null;
}

export interface ProductStructuredInput {
  name: string;
  /** Tam açıklama (düz metne çevrilir). */
  description: string | null;
  url: string;
  /** Kalıcı, mutlak görsel adresleri; birincil önce (Vitrin V4 B.2). */
  images: readonly string[];
  sku: string | null;
  barcode: string | null;
  /** Vitrin V4 — marka ve üretici = mağaza (ürünler mağazanın kendi üretimi). */
  brandName: string | null;
  /** Vitrin (etkili) fiyatı — kart ve ürün sayfasıyla aynı (Faz 34 displayPriceFor). */
  price: number;
  /** Varyantların fiyatları farklıysa en yüksek etkili fiyat (AggregateOffer). */
  highPrice?: number | null;
  inStock: boolean;
  sellerName: string;
  /** Yayımlanmış İade ve Cayma metnindeki cayma süresi (gün); yoksa iade politikası yazılmaz. */
  returnDays?: number | null;
  /** Mağazanın kargo ayarı; yoksa shippingDetails yazılmaz. */
  shipping?: { fee: number; freeShippingThreshold: number | null } | null;
}

function merchantReturnPolicy(days: number | null | undefined): Json | null {
  if (!days || days <= 0) return null;
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "TR",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: days,
  };
}

function shippingDetails(shipping: ProductStructuredInput["shipping"], price: number): Json | null {
  if (!shipping) return null;
  const free = shipping.fee <= 0 || (shipping.freeShippingThreshold !== null && price >= shipping.freeShippingThreshold);
  return {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: (free ? 0 : shipping.fee).toFixed(2), currency: "TRY" },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "TR" },
  };
}

export function productJsonLd(input: ProductStructuredInput): Json {
  const availability = input.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const common = {
    availability,
    url: input.url,
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@type": "Organization", name: input.sellerName },
    hasMerchantReturnPolicy: merchantReturnPolicy(input.returnDays),
    shippingDetails: shippingDetails(input.shipping, input.price),
  };
  const offers =
    input.highPrice && input.highPrice > input.price
      ? compact({ "@type": "AggregateOffer", priceCurrency: "TRY", lowPrice: input.price.toFixed(2), highPrice: input.highPrice.toFixed(2), ...common })
      : compact({ "@type": "Offer", priceCurrency: "TRY", price: input.price.toFixed(2), ...common });
  return compact({
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: plainTextDescription(input.description),
    image: input.images.length > 0 ? [...input.images] : null,
    sku: input.sku?.trim() || null,
    ...gtinField(input.barcode),
    brand: input.brandName ? { "@type": "Brand", name: input.brandName } : null,
    manufacturer: input.brandName ? { "@type": "Organization", name: input.brandName } : null,
    url: input.url,
    offers,
  });
}

export function breadcrumbJsonLd(items: ReadonlyArray<{ name: string; url: string }>): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url })),
  };
}

export interface StoreStructuredInput {
  name: string;
  legalName: string | null;
  url: string;
  logo: string | null;
  telephone: string | null;
  email: string | null;
  address: string | null;
  sameAs: string[];
}

export function onlineStoreJsonLd(input: StoreStructuredInput): Json {
  return compact({
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: input.name,
    legalName: input.legalName,
    url: input.url,
    logo: input.logo,
    telephone: input.telephone,
    email: input.email,
    address: input.address ? { "@type": "PostalAddress", streetAddress: input.address, addressCountry: "TR" } : null,
    sameAs: input.sameAs.filter((link) => /^https:\/\//.test(link)),
  });
}

/** Vitrin V4 B.3 — WebSite + site içi arama (SearchAction → /ara?q=). */
export function webSiteJsonLd(input: { name: string; url: string; searchUrlTemplate: string }): Json {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: input.name,
    url: input.url,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: input.searchUrlTemplate },
      "query-input": "required name=search_term_string",
    },
  };
}

/** Vitrin V4 B.4 — kategori sayfasının ürün listesi (sıra sayfadakiyle aynı). */
export function itemListJsonLd(input: { name: string; url: string; items: ReadonlyArray<{ name: string; url: string }> }): Json {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: input.name,
    url: input.url,
    numberOfItems: input.items.length,
    itemListElement: input.items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, url: item.url })),
  };
}

/** Meta açıklama yedeği (kategori/yasal/liste sayfaları) — gerçek ad ve mağaza adıyla, içerik uydurmadan. */
export function fallbackDescription(pageName: string, storeName: string): string {
  return `${pageName} — ${storeName} ürünleri ve alışveriş bilgileri.`;
}
