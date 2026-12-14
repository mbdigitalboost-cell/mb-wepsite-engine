import assert from "node:assert/strict";
import { test } from "node:test";
import { breadcrumbJsonLd, fallbackDescription, gtinField, isValidGtin, itemListJsonLd, onlineStoreJsonLd, plainTextDescription, productJsonLd, webSiteJsonLd } from "../lib/seo/store-structured-data.ts";
import { categoriesWithActiveProducts } from "../lib/seo/category-coverage.ts";
import { buildStoreSitemap } from "../lib/sites/store-sitemap.ts";

/** Faz 37 Kısım C — JSON-LD (Google Rich Results biçimi) ve boş kategoriler. */

test("Product JSON-LD: Offer with TRY price, availability, GTIN from barcode, brand; never ratings", () => {
  const json = productJsonLd({
    name: "Canik Uyumlu Kydex Tabanca Kılıfı – Coyote",
    description: "Canik uyumlu kydex kılıf.",
    url: "https://www.t46store.com/urun/canik",
    images: ["https://www.t46store.com/gorsel/urun/a/canik", "https://www.t46store.com/gorsel/urun/b/canik-siyah"],
    sku: "0003",
    barcode: "8680000000013",
    brandName: "CANİK",
    price: 1000,
    highPrice: 1000,
    inStock: true,
    sellerName: "Taktikalp46",
  });
  assert.equal(json["@context"], "https://schema.org");
  assert.equal(json["@type"], "Product");
  assert.equal(json.gtin13, "8680000000013");
  assert.deepEqual(json.image, ["https://www.t46store.com/gorsel/urun/a/canik", "https://www.t46store.com/gorsel/urun/b/canik-siyah"]);
  assert.deepEqual(json.manufacturer, { "@type": "Organization", name: "CANİK" });
  assert.deepEqual(json.brand, { "@type": "Brand", name: "CANİK" });
  const offer = json.offers as Record<string, unknown>;
  assert.equal(offer["@type"], "Offer");
  assert.equal(offer.price, "1000.00");
  assert.equal(offer.priceCurrency, "TRY");
  assert.equal(offer.availability, "https://schema.org/InStock");
  assert.equal(offer.itemCondition, "https://schema.org/NewCondition");
  // İade/kargo bilgisi verilmediyse uydurulmaz.
  assert.ok(!("hasMerchantReturnPolicy" in offer) && !("shippingDetails" in offer));
  assert.ok(!("aggregateRating" in json) && !("review" in json));
  // Farklı fiyatlı varyantlar → AggregateOffer; stok yok → OutOfStock; boş alanlar yazılmaz.
  const ranged = productJsonLd({ name: "X", description: null, url: "u", images: [], sku: null, barcode: "abc", brandName: null, price: 900, highPrice: 1200, inStock: false, sellerName: "S" });
  assert.equal((ranged.offers as Record<string, unknown>)["@type"], "AggregateOffer");
  assert.equal((ranged.offers as Record<string, unknown>).availability, "https://schema.org/OutOfStock");
  assert.ok(!("brand" in ranged) && !("image" in ranged) && !("sku" in ranged) && !("gtin13" in ranged));
  assert.deepEqual(gtinField("12345"), {});
  assert.equal((ranged.offers as Record<string, unknown>).itemCondition, "https://schema.org/NewCondition");
  assert.deepEqual((ranged.offers as Record<string, unknown>).seller, { "@type": "Organization", name: "S" });
});

test("Vitrin V4: GTIN kontrol hanesi; geçersiz barkod gtin olarak gönderilmez", () => {
  assert.equal(isValidGtin("8680000000013"), true);
  assert.equal(isValidGtin("8680000000018"), false);
  assert.equal(isValidGtin("96385074"), true);
  assert.equal(isValidGtin("036000291452"), true);
  assert.deepEqual(gtinField("8680000000018"), {});
  assert.deepEqual(gtinField("036000291452"), { gtin12: "036000291452" });
});

test("Vitrin V4: iade politikası ve kargo yalnız ayardan; açıklama düz metin", () => {
  const base = { name: "K", url: "u", images: [], sku: null, barcode: null, brandName: "Taktikalp46", inStock: true, sellerName: "Taktikalp46" };
  const json = productJsonLd({
    ...base,
    description: "Kılıf açıklaması.\n\n- Uyumlu: Canik\n- 3 iş günü içinde kargoda",
    price: 1500,
    returnDays: 14,
    shipping: { fee: 150, freeShippingThreshold: 2000 },
  });
  assert.equal(json.description, "Kılıf açıklaması. Uyumlu: Canik 3 iş günü içinde kargoda");
  const offer = json.offers as Record<string, Record<string, unknown>>;
  assert.equal(offer.hasMerchantReturnPolicy.merchantReturnDays, 14);
  assert.equal(offer.hasMerchantReturnPolicy.applicableCountry, "TR");
  assert.deepEqual(offer.shippingDetails.shippingRate, { "@type": "MonetaryAmount", value: "150.00", currency: "TRY" });
  // Eşik üstü fiyatta kargo 0.
  const free = productJsonLd({ ...base, description: null, price: 2500, shipping: { fee: 150, freeShippingThreshold: 2000 } });
  assert.equal((free.offers as Record<string, Record<string, Record<string, unknown>>>).shippingDetails.shippingRate.value, "0.00");
  assert.equal(plainTextDescription("  \n "), null);
});

test("Vitrin V4: WebSite + SearchAction ve kategori ItemList", () => {
  const site = webSiteJsonLd({ name: "Taktikalp46", url: "https://www.t46store.com/", searchUrlTemplate: "https://www.t46store.com/ara?q={search_term_string}" });
  assert.equal(site["@type"], "WebSite");
  const action = site.potentialAction as Record<string, Record<string, unknown> | string>;
  assert.equal((action.target as Record<string, unknown>).urlTemplate, "https://www.t46store.com/ara?q={search_term_string}");
  assert.equal(action["query-input"], "required name=search_term_string");
  const list = itemListJsonLd({ name: "Kılıflar", url: "https://www.t46store.com/kategori/k", items: [{ name: "A", url: "a" }, { name: "B", url: "b" }] });
  assert.equal(list.numberOfItems, 2);
  assert.deepEqual((list.itemListElement as Array<Record<string, unknown>>).map((item) => item.position), [1, 2]);
});

test("BreadcrumbList and OnlineStore", () => {
  const crumbs = breadcrumbJsonLd([
    { name: "Ana Sayfa", url: "https://www.t46store.com/" },
    { name: "Kılıflar", url: "https://www.t46store.com/kategori/kiliflar" },
  ]);
  assert.equal(crumbs["@type"], "BreadcrumbList");
  assert.deepEqual((crumbs.itemListElement as Array<Record<string, unknown>>).map((item) => item.position), [1, 2]);
  const store = onlineStoreJsonLd({
    name: "Taktikalp46",
    legalName: "TAKTİKALP46",
    url: "https://www.t46store.com/",
    logo: null,
    telephone: "0537 322 26 46",
    email: null,
    address: "Vadi Mahallesi 97058 Sokak No:91 Onikişubat / Kahramanmaraş",
    sameAs: ["https://www.instagram.com/x", "javascript:alert(1)"],
  });
  assert.equal(store["@type"], "OnlineStore");
  assert.deepEqual(store.sameAs, ["https://www.instagram.com/x"]);
  assert.ok(!("email" in store) && !("logo" in store));
  assert.equal(fallbackDescription("Kılıflar", "Taktikalp46"), "Kılıflar — Taktikalp46 ürünleri ve alışveriş bilgileri.");
});

test("empty categories: a category counts as filled through its subcategories; inactive products don't count", () => {
  const categories = [
    { id: "silah", parentId: null },
    { id: "canik-kilif", parentId: "silah" },
    { id: "bicak", parentId: null },
    { id: "giyim", parentId: null },
  ];
  const filled = categoriesWithActiveProducts(
    categories,
    [
      { categoryId: "canik-kilif", productId: "canik" },
      { categoryId: "giyim", productId: "pasif" },
    ],
    new Set(["canik"]),
  );
  assert.deepEqual([...filled].sort(), ["canik-kilif", "silah"]);
  // Sitemap'e yalnız dolu kategoriler verilir (sitemap-data filtreler); builder verilenleri yazar.
  const entries = buildStoreSitemap({
    canonicalOrigin: "https://www.t46store.com",
    storeSlug: "taktikalp46",
    categories: categories.filter((c) => filled.has(c.id)).map((c) => ({ slug: c.id, isActive: true, updatedAt: null })),
    products: [],
    brands: [],
  });
  const urls = entries.map((entry) => entry.url);
  assert.ok(urls.includes("https://www.t46store.com/kategori/silah"));
  assert.ok(!urls.includes("https://www.t46store.com/kategori/bicak"));
  assert.ok(!urls.includes("https://www.t46store.com/kategori/giyim"));
});

test("Vitrin V4 B.6: sitemap ürün adreslerinde görsel girdileri ve lastmod = updated_at", () => {
  const entries = buildStoreSitemap({
    canonicalOrigin: "https://www.t46store.com",
    storeSlug: "taktikalp46",
    categories: [],
    products: [
      { slug: "canik", isActive: true, updatedAt: "2026-12-14T10:00:00Z", imagePaths: ["/gorsel/urun/a/canik-siyah", "/gorsel/urun/b/canik", "https://evil.example/x"] },
      { slug: "bicak", isActive: true, updatedAt: null, imagePaths: [] },
    ],
    brands: [],
  });
  const canik = entries.find((entry) => entry.url === "https://www.t46store.com/urun/canik");
  assert.deepEqual(canik?.images, ["https://www.t46store.com/gorsel/urun/a/canik-siyah", "https://www.t46store.com/gorsel/urun/b/canik"]);
  assert.equal(canik?.lastModified?.toISOString(), "2026-12-14T10:00:00.000Z");
  const bicak = entries.find((entry) => entry.url === "https://www.t46store.com/urun/bicak");
  assert.ok(bicak && !("images" in bicak));
});
