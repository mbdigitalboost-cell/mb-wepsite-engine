import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bankTransferPrice,
  computeShippingCharges,
  orderGrandTotal,
  type ShippingFeeSettings,
} from "../lib/commerce/shipping-fee.ts";
import { resolveDiscount, type DiscountDataSource, type DiscountRow } from "../lib/commerce/discount-rules.ts";
import {
  shouldGrantWelcomeDiscount,
  welcomeDiscountPercentFromSettings,
  welcomeDiscountRow,
  withWelcomeDiscountPercent,
} from "../lib/commerce/welcome-discount-rules.ts";
import { computeFinalRefund, computeReturnRefund } from "../lib/commerce/returns/amounts.ts";
import { siteHostFromOrigin, whatsappDefaultMessage, whatsappLink, whatsappNumberFromProfile, whatsappProductMessage } from "../lib/commerce/whatsapp.ts";
import { renderLegalTemplate, withPaymentDiscountLines } from "../lib/legal/template.ts";

/**
 * Vitrin V2 — VITRIN_V2_DEVIR.md §9.1 senaryoları (panelde girilecek değerlerle:
 * kapıda ödeme 200 TL, Havale/EFT %10, ilk üyelik %5; kargo 250 TL, 2.000 TL üzeri ücretsiz).
 */
const SETTINGS: ShippingFeeSettings = {
  shippingFee: 250,
  freeShippingThreshold: 2000,
  thresholdBasis: "before_discount",
  codFee: 200,
  bankTransferDiscountPercent: 10,
};
const charges = (itemsTotal: number, discountAmount: number, paymentMethod: string, settings = SETTINGS) =>
  computeShippingCharges({ itemsTotal, discountAmount, paymentMethod, settings });

test("§9.1 misafir + Kapıda Nakit: 3.000 + 200 = 3.200,00", () => {
  const c = charges(3000, 0, "Kapıda Nakit");
  assert.equal(c.codFee, 200);
  assert.equal(c.paymentDiscount, 0);
  assert.equal(c.paymentDiscountPercent, null);
  assert.equal(c.grandTotal, 3200);
});

test("§9.1 misafir + Havale: 3.000 − %10 = 2.700,00 (kapıda ücreti yok)", () => {
  const c = charges(3000, 0, "Havale-EFT");
  assert.equal(c.paymentDiscount, 300);
  assert.equal(c.paymentDiscountPercent, 10);
  assert.equal(c.codFee, 0);
  assert.equal(c.grandTotal, 2700);
});

test("§9.1 kart: indirim de ek ücret de yok", () => {
  const c = charges(3000, 0, "Kredi Kartı");
  assert.equal(c.paymentDiscount, 0);
  assert.equal(c.codFee, 0);
  assert.equal(c.grandTotal, 3000);
});

test("§9.1 yeni üye ilk sipariş + Havale: 3.000 → %5 = 2.850 → %10 = 2.565,00", () => {
  const welcome = (3000 * 5) / 100;
  const c = charges(3000, welcome, "Havale-EFT");
  assert.equal(c.paymentDiscount, 285);
  assert.equal(c.grandTotal, 2565);
});

test("§9.1 palaska 1.500 + Havale (misafir): 1.350 + 250 kargo = 1.600,00 — indirim kargoya uygulanmaz", () => {
  const c = charges(1500, 0, "Havale-EFT");
  assert.equal(c.shippingFee, 250);
  assert.equal(c.paymentDiscount, 150);
  assert.equal(c.grandTotal, 1600);
});

test("ücretsiz kargo eşiği indirim ÖNCESİ ürün tutarına bakar (before_discount korunur)", () => {
  // 2.100 TL Havale: indirim sonrası 1.890 ama eşik 2.100'e bakar → kargo ücretsiz.
  const c = charges(2100, 0, "Havale-EFT");
  assert.equal(c.shippingFee, 0);
  assert.equal(c.grandTotal, 1890);
});

test("ayar 0 → Havale indirimi yok; ürün sayfası satırı da çıkmaz", () => {
  const off = { ...SETTINGS, bankTransferDiscountPercent: 0 };
  assert.equal(charges(3000, 0, "Havale-EFT", off).grandTotal, 3000);
  assert.equal(bankTransferPrice(3000, off), null);
});

test("ürün sayfası Havale fiyatı: TP9 Özel Desen 3.500 → 3.150; 3.000 → 2.700", () => {
  assert.equal(bankTransferPrice(3500, SETTINGS), 3150);
  assert.equal(bankTransferPrice(3000, SETTINGS), 2700);
});

test("yüzde 0–50 aralığına kırpılır; kuruş yuvarlaması", () => {
  assert.equal(charges(100, 0, "Havale-EFT", { ...SETTINGS, bankTransferDiscountPercent: 80 }).paymentDiscount, 50);
  assert.equal(charges(99.99, 0, "Havale-EFT", { ...SETTINGS, shippingFee: 0 }).grandTotal, 89.99);
});

test("orderGrandTotal kayıtlı alanlarla aynı toplamı verir", () => {
  assert.equal(orderGrandTotal({ subtotal: 3000, discount_amount: 150, payment_discount_amount: 285, shipping_fee: 0, cod_fee: 0 }), 2565);
  assert.equal(orderGrandTotal({ subtotal: 1500, discount_amount: 0, payment_discount_amount: 150, shipping_fee: 250, cod_fee: 0 }), 1600);
  // V2 öncesi sipariş: alan yok → 0.
  assert.equal(orderGrandTotal({ subtotal: 3000, shipping_fee: 0, cod_fee: 200 }), 3200);
});

// ---------- Hoş geldin indirimi ----------

test("hoş geldin ayarı: JSON'dan okunur, bozuk/0 → kapalı, 50 üstü kırpılır, diğer anahtarlar korunur", () => {
  assert.equal(welcomeDiscountPercentFromSettings({ welcome_discount_percent: 5 }), 5);
  assert.equal(welcomeDiscountPercentFromSettings({ welcome_discount_percent: "7,5" }), 7.5);
  assert.equal(welcomeDiscountPercentFromSettings({ welcome_discount_percent: 0 }), 0);
  assert.equal(welcomeDiscountPercentFromSettings(null), 0);
  assert.equal(welcomeDiscountPercentFromSettings({ welcome_discount_percent: 90 }), 50);
  assert.deepEqual(withWelcomeDiscountPercent({ other: true }, 5), { other: true, welcome_discount_percent: 5 });
});

test("hoş geldin satırı yalnız YENİ müşteriye, bir kez, ayar > 0 iken açılır", () => {
  assert.equal(shouldGrantWelcomeDiscount({ percent: 5, isNewCustomer: true, alreadyGranted: false }), true);
  assert.equal(shouldGrantWelcomeDiscount({ percent: 5, isNewCustomer: false, alreadyGranted: false }), false);
  assert.equal(shouldGrantWelcomeDiscount({ percent: 5, isNewCustomer: true, alreadyGranted: true }), false);
  assert.equal(shouldGrantWelcomeDiscount({ percent: 0, isNewCustomer: true, alreadyGranted: false }), false);
  const row = welcomeDiscountRow({ storeId: "s1", storeCustomerId: "sc1", userId: "u1", percent: 5 });
  assert.equal(row.discount_type, "auto");
  assert.equal(row.value_type, "percentage");
  assert.equal(row.max_uses, 1);
  assert.equal(row.created_by, "u1");
});

function memorySource(rows: DiscountRow[], usage: Record<string, number>): DiscountDataSource {
  return {
    listActiveCodes: async () => rows.filter((row) => row.discount_type === "code"),
    findStoreCustomerId: async (_storeId, userId) => (userId === "u1" ? "sc1" : null),
    listActiveAuto: async (_storeId, storeCustomerId) => rows.filter((row) => row.discount_type === "auto" && row.store_customer_id === storeCustomerId),
    countUsage: async (id) => usage[id] ?? 0,
  };
}

const WELCOME: DiscountRow = {
  id: "w1",
  discount_type: "auto",
  code: null,
  value_type: "percentage",
  value: 5,
  expires_at: null,
  max_uses: 1,
  min_order_amount: null,
  store_customer_id: "sc1",
  guest_email: null,
  guest_phone: null,
  created_by: "u1",
};

test("yeni üye ilk sipariş: hoş geldin %5 uygulanır ve 'hoş geldin' olarak işaretlenir", async () => {
  const result = await resolveDiscount(memorySource([WELCOME], {}), { storeId: "s1", subtotal: 3000, userId: "u1" });
  assert.equal(result.status, "applied");
  if (result.status !== "applied") return;
  assert.equal(result.discount.amount, 150);
  assert.equal(result.discount.isWelcome, true);
  assert.equal(charges(3000, result.discount.amount, "Havale-EFT").grandTotal, 2565);
});

test("aynı üye 2. sipariş: hoş geldin kullanıldı → yalnız Havale: 2.700,00", async () => {
  const result = await resolveDiscount(memorySource([WELCOME], { w1: 1 }), { storeId: "s1", subtotal: 3000, userId: "u1" });
  assert.equal(result.status, "none");
  assert.equal(charges(3000, 0, "Havale-EFT").grandTotal, 2700);
});

test("misafire hoş geldin uygulanmaz", async () => {
  const result = await resolveDiscount(memorySource([WELCOME], {}), { storeId: "s1", subtotal: 3000, userId: null });
  assert.equal(result.status, "none");
});

test("birden çok 'auto' satır: kullanılmış hoş geldin atlanır, sıradaki geçerli satır uygulanır", async () => {
  const loyalty: DiscountRow = { ...WELCOME, id: "a2", value: 10, max_uses: null, created_by: "admin" };
  const result = await resolveDiscount(memorySource([WELCOME, loyalty], { w1: 1 }), { storeId: "s1", subtotal: 1000, userId: "u1" });
  assert.equal(result.status, "applied");
  if (result.status !== "applied") return;
  assert.equal(result.discount.id, "a2");
  assert.equal(result.discount.isWelcome, false);
});

// ---------- İade ----------

test("iade: Havale indirimi ürün değerini düşürür, oransal dağıtılır; tam iade ödeneni geri verir", () => {
  const order = { subtotal: 3000, discountAmount: 150, paymentDiscount: 285, alreadyRefunded: 0 };
  const lines = [
    { orderItemId: "a", lineTotal: 1500, quantity: 1, returnQuantity: 1, previouslyReturnedQuantity: 0 },
    { orderItemId: "b", lineTotal: 1500, quantity: 1, returnQuantity: 1, previouslyReturnedQuantity: 0 },
  ];
  const partial = computeReturnRefund(order, [lines[0]]);
  assert.equal(partial.total, 1282.5);
  assert.equal(computeFinalRefund(order, lines, true).total, 2565);
});

// ---------- WhatsApp ----------

test("WhatsApp numarası profildeki biçimden wa.me biçimine çevrilir", () => {
  assert.equal(whatsappNumberFromProfile("0537 322 26 46"), "905373222646");
  assert.equal(whatsappNumberFromProfile("+90 537 322 26 46"), "905373222646");
  assert.equal(whatsappNumberFromProfile("5373222646"), "905373222646");
  assert.equal(whatsappNumberFromProfile("https://wa.me/905373222646"), "905373222646");
  assert.equal(whatsappNumberFromProfile(""), null);
  assert.equal(whatsappNumberFromProfile("abc"), null);
  assert.equal(whatsappNumberFromProfile(undefined), null);
});

test("WhatsApp bağlantısı ve mesajlar", () => {
  assert.equal(siteHostFromOrigin("https://www.ornek-magaza.com"), "ornek-magaza.com");
  assert.equal(whatsappDefaultMessage("ornek-magaza.com"), "Merhaba, ornek-magaza.com üzerinden yazıyorum.");
  assert.equal(
    whatsappLink("905551112233", "Merhaba, a b"),
    "https://wa.me/905551112233?text=Merhaba%2C%20a%20b",
  );
  assert.equal(
    whatsappProductMessage("TP9 Kılıf", "https://ornek.com/urun/tp9"),
    "Merhaba, şu ürün hakkında bilgi almak istiyorum: TP9 Kılıf https://ornek.com/urun/tp9",
  );
});

// ---------- Yasal metin ----------

test("yayımlanmış (eski) yasal metne Havale satırları render sırasında eklenir; değer yoksa düşer", () => {
  const oldBody = "**Kargo:** {{siparis.kargo}}\n**Kapıda ödeme ücreti:** {{siparis.kapida_odeme_ucreti}}\n\nKapıda ödeme seçildiğinde {{kargo.kapida_odeme_ucreti}} ek ücret alınır.";
  const injected = withPaymentDiscountLines(oldBody);
  assert.match(injected, /Havale\/EFT indirimi/);
  assert.equal(withPaymentDiscountLines(injected), injected, "ikinci kez eklenmez");

  const withDiscount = renderLegalTemplate(oldBody, {
    "siparis.kargo": "₺0,00",
    "siparis.kapida_odeme_ucreti": null,
    "siparis.odeme_indirimi": "₺300,00",
    "siparis.odeme_indirimi_yuzde": "%10",
    "kargo.kapida_odeme_ucreti": "₺200,00",
    "odeme.havale_indirimi": "%10",
  });
  assert.match(withDiscount, /\*\*Havale\/EFT indirimi \(%10\):\*\* −₺300,00/);
  assert.match(withDiscount, /Havale\/EFT ile ödemede.*%10 indirim uygulanır\./);
  assert.doesNotMatch(withDiscount, /Kapıda ödeme ücreti:/);

  const noDiscount = renderLegalTemplate(oldBody, { "siparis.kargo": "₺0,00", "siparis.kapida_odeme_ucreti": "₺200,00", "kargo.kapida_odeme_ucreti": "₺200,00" });
  assert.doesNotMatch(noDiscount, /Havale/);
  assert.match(noDiscount, /\*\*Kapıda ödeme ücreti:\*\* ₺200,00/);
});

test("discountSnapshotLabel: kod → kod; hoş geldin → 'Hoş geldin %5'; diğer otomatik → null", async () => {
  const { discountSnapshotLabel } = await import("../lib/commerce/discount-rules.ts");
  assert.equal(discountSnapshotLabel({ code: "YAZ10", isWelcome: false, valueType: "percentage", value: 10 }), "YAZ10");
  assert.equal(discountSnapshotLabel({ code: null, isWelcome: true, valueType: "percentage", value: 5 }), "Hoş geldin %5");
  assert.equal(discountSnapshotLabel({ code: null, isWelcome: false, valueType: "percentage", value: 5 }), null);
  assert.equal(discountSnapshotLabel(null), null);
});
