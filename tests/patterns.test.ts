import assert from "node:assert/strict";
import { test } from "node:test";
import { patternLabel, resolveLinePattern, selectionRequiresPattern } from "../lib/commerce/patterns.ts";
import { makeCartLineId } from "../lib/commerce/cart-line-id.ts";
import { orderCartLineSchema } from "../lib/validation/order.ts";
import { renderOrderConfirmation, type EmailOrder, type EmailStore } from "../lib/commerce/order-emails/templates.ts";
import { formatOrderLines, formatWithdrawalException } from "../lib/legal/context.ts";
import { isLinePersonalized, selectReturnLines } from "../lib/commerce/returns/eligibility.ts";
import { renderLegalTemplate } from "../lib/legal/template.ts";
import { legalOrderFromCheckout } from "../lib/legal/acceptance.ts";

const GROUPS = [
  {
    values: [
      { id: "v-siyah", requiresPattern: false },
      { id: "v-ozel", requiresPattern: true },
    ],
  },
];

const STORE_A_PATTERNS = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Kamuflaj" },
  { id: "22222222-2222-4222-8222-222222222222", name: "Topografik" },
];
/** Başka bir mağazanın deseni: çağıran yalnız kendi mağazasının aktif desenlerini verir, bu kimlik orada yoktur. */
const OTHER_STORE_PATTERN_ID = "99999999-9999-4999-8999-999999999999";

test("desen isteyen değer seçilince desen zorunlu; diğer değerde değil", () => {
  assert.equal(selectionRequiresPattern(GROUPS, ["v-ozel"]), true);
  assert.equal(selectionRequiresPattern(GROUPS, ["v-siyah"]), false);
  assert.equal(selectionRequiresPattern(GROUPS, []), false);
});

test("desen zorunluyken desensiz satır reddedilir", () => {
  const result = resolveLinePattern({ productName: "Kılıf", requiresPattern: true, patternId: null, storePatterns: STORE_A_PATTERNS });
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /desen seçin/);
});

test("başka mağazanın (ya da pasif) deseni reddedilir", () => {
  const result = resolveLinePattern({ productName: "Kılıf", requiresPattern: true, patternId: OTHER_STORE_PATTERN_ID, storePatterns: STORE_A_PATTERNS });
  assert.equal(result.ok, false);
});

test("geçerli desenin adı istemciden değil mağaza listesinden alınır", () => {
  const result = resolveLinePattern({ productName: "Kılıf", requiresPattern: true, patternId: STORE_A_PATTERNS[0].id, storePatterns: STORE_A_PATTERNS });
  assert.deepEqual(result, { ok: true, pattern: { id: STORE_A_PATTERNS[0].id, name: "Kamuflaj" } });
});

test("desen istemeyen satırda gönderilen desen yok sayılır", () => {
  const result = resolveLinePattern({ productName: "Kılıf", requiresPattern: false, patternId: STORE_A_PATTERNS[0].id, storePatterns: STORE_A_PATTERNS });
  assert.deepEqual(result, { ok: true, pattern: null });
});

test("sepet: aynı ürün iki farklı desenle iki ayrı satır; desensiz kimlik değişmez", () => {
  const a = makeCartLineId("p1", "v1", [], STORE_A_PATTERNS[0].id);
  const b = makeCartLineId("p1", "v1", [], STORE_A_PATTERNS[1].id);
  assert.notEqual(a, b);
  assert.equal(makeCartLineId("p1", "v1", ["x", "a"]), "p1|v1|a|x");
  assert.equal(makeCartLineId("p1", "v1", ["x", "a"], null), "p1|v1|a|x");
});

test("sipariş satırı şeması desen kimliğini kabul eder, ad alanı yoktur", () => {
  const parsed = orderCartLineSchema.parse({ productSlug: "urun", variantId: null, addonIds: [], patternId: STORE_A_PATTERNS[0].id, quantity: 1, patternName: "Sahte" });
  assert.equal(parsed.patternId, STORE_A_PATTERNS[0].id);
  assert.equal("patternName" in parsed, false);
  assert.equal(orderCartLineSchema.safeParse({ productSlug: "urun", variantId: null, addonIds: [], patternId: "desen", quantity: 1 }).success, false);
  assert.equal(orderCartLineSchema.parse({ productSlug: "urun", variantId: null, addonIds: [], quantity: 1 }).patternId, undefined);
});

test("etiket, e-posta ve sözleşme satırında 'Desen: <ad>' yazar", () => {
  assert.equal(patternLabel("Kamuflaj"), "Desen: Kamuflaj");
  assert.equal(patternLabel(null), null);
  assert.equal(patternLabel("  "), null);

  const order: EmailOrder = {
    orderNumber: 1,
    createdAt: "2026-12-15T10:00:00.000Z",
    isTest: true,
    isGuest: true,
    customerName: "Test",
    items: [{ name: "Kılıf", variantLabel: "Özel Desen", patternName: "Kamuflaj", addons: [], quantity: 1, unitPrice: 3500, lineTotal: 3500 }],
    subtotal: 3500,
    discountAmount: 0,
    discountCode: null,
    shippingFee: 0,
    codFee: 0,
    total: 3500,
    paymentMethod: "Kapıda Nakit",
    address: { neighborhood: "Mah.", line: "Sk.", district: "İlçe", city: "İl" },
    billing: { type: "individual", name: null, taxOffice: null, sameAsShipping: true, line: null, district: null, city: null },
    carrier: null,
    trackingNumber: null,
    bankTransfer: null,
  };
  const store: EmailStore = {
    name: "Örnek Mağaza",
    homeUrl: "https://ornek-magaza.example/",
    logoUrl: null,
    ordersUrl: "https://ornek-magaza.example/siparislerim",
    legalLinks: [],
    returnsPolicyUrl: null,
    withdrawalFormUrl: null,
    seller: null,
  };
  const email = renderOrderConfirmation(store, order, null);
  assert.match(email.html, /Desen: Kamuflaj/);
  assert.match(email.text, /Desen: Kamuflaj/);

  const legal = formatOrderLines([{ name: "Kılıf", variant: "Özel Desen", pattern: "Kamuflaj", addons: [], quantity: 1, lineTotal: 3500 }]);
  assert.match(legal, /Kılıf \(Özel Desen, Desen: Kamuflaj\)/);
});

// ── Desen seçici ek 1: desenli satır kişiye özel (cayma dışı) ──────────────

test("desenli satır kişiye özel sayılır (tek kural: isLinePersonalized)", () => {
  assert.equal(isLinePersonalized(false, [], "Kamuflaj"), true);
  assert.equal(isLinePersonalized(false, [], "  "), false);
  assert.equal(isLinePersonalized(false, [false], null), false);
  assert.equal(isLinePersonalized(true, [], null), true);
});

const RETURN_LINES = [
  { id: "a", productName: "Desenli Kılıf", quantity: 1, lineTotal: 4000, returnedQuantity: 0, personalized: isLinePersonalized(false, [], "Kamuflaj") },
  { id: "b", productName: "Siyah Kılıf", quantity: 2, lineTotal: 6000, returnedQuantity: 0, personalized: isLinePersonalized(false, [], null) },
];

test("sunucu: desenli satır iade talebine eklenemez", () => {
  const result = selectReturnLines("return", RETURN_LINES, { a: 1 });
  assert.equal(result.ok, false);
  assert.match(!result.ok ? result.error : "", /Desenli Kılıf.*cayma kapsamı dışında/);
  // Desensiz satır seçilebilir; desenli satır 0 adetle gelirse yok sayılır.
  const ok = selectReturnLines("return", RETURN_LINES, { a: 0, b: 1 });
  assert.ok(ok.ok);
  assert.deepEqual(ok.ok ? ok.selected.map((s) => [s.orderItemId, s.returnQuantity]) : [], [["b", 1]]);
  // Sipariş iptali (kargodan önce) cayma değildir; desenli satır da iptal edilir.
  const cancel = selectReturnLines("cancel", RETURN_LINES, {});
  assert.ok(cancel.ok);
  assert.equal(cancel.ok ? cancel.selected.length : 0, 2);
});

const PUBLISHED_TAIL =
  "### Cayma hakkının kullanılamayacağı durumlar\r\n\r\n- Alıcının istekleri veya kişisel ihtiyaçları doğrultusunda hazırlanan ürünler.\r\n\r\nBu istisnalar, ürünün ayıplı (kusurlu) olması hâlinde 6502 sayılı Kanun'dan doğan haklarınızı etkilemez.\r\n\r\n## 8. Şikâyet";

test("yasal metin: desenli satır varsa md. 15/1-ç istisna cümlesi ürünleri adıyla sayar", () => {
  const lines = [
    { name: "Canik Kılıf", variant: "Özel Desen", pattern: "Kamuflaj", addons: [], quantity: 1, lineTotal: 4000, personalized: true },
    { name: "Palaska", variant: null, pattern: null, addons: [], quantity: 1, lineTotal: 900, personalized: false },
  ];
  const sentence = formatWithdrawalException(lines);
  assert.ok(sentence);
  assert.match(sentence, /md\. 15\/1-ç/);
  assert.match(sentence, /Canik Kılıf \(Özel Desen, Desen: Kamuflaj\)/);
  assert.doesNotMatch(sentence, /Palaska/);

  const rendered = renderLegalTemplate(PUBLISHED_TAIL, { "siparis.cayma_istisnasi": sentence });
  assert.match(rendered, /\*\*Bu siparişte:\*\* Bu siparişteki şu ürünler[^\n]*Kamuflaj[^\n]*\n\nBu istisnalar, ürünün ayıplı/);
  // Desenli satır yok ya da sipariş dışı sayfa → satır hiç görünmez.
  assert.equal(formatWithdrawalException([lines[1]]), null);
  assert.doesNotMatch(renderLegalTemplate(PUBLISHED_TAIL, {}), /Bu siparişte/);
});

test("ödeme anındaki yasal sipariş: desenli satır kişiye özel işaretlenir", () => {
  const order = legalOrderFromCheckout({
    orderNumber: 1,
    date: new Date("2026-12-15T10:00:00Z"),
    customerName: "Test",
    customerPhone: "05550000000",
    customerEmail: null,
    address: { neighborhood: "Mah.", line: "Sk.", district: "İlçe", city: "İl" },
    billing: { type: "individual", name: null, taxOffice: null, sameAsShipping: true, addressLine: null, district: null, city: null },
    lines: [
      { productName: "Canik Kılıf", variantLabel: "Özel Desen", patternName: "Kamuflaj", addons: [], quantity: 1, lineTotal: 4000 },
      { productName: "Canik Kılıf", variantLabel: "Siyah", patternName: null, addons: [], quantity: 1, lineTotal: 4000 },
    ],
    subtotal: 8000,
    discountAmount: 0,
    discountCode: null,
    shippingFee: 0,
    codFee: 0,
    paymentDiscount: 0,
    paymentDiscountPercent: null,
    total: 8000,
    paymentMethod: "Havale-EFT",
  });
  assert.deepEqual(order.lines.map((line) => line.personalized), [true, false]);
});
