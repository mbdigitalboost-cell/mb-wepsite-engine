import assert from "node:assert/strict";
import { test } from "node:test";
import { DISCOUNT_STATE_LABELS, discountState, discountValueLabel, recipientToFormFields, safeReturnTo } from "../components/dashboard/marketing/discounts-view.ts";

const B = "/dashboard/customers/c1/stores/s1";
const DEFAULT = `${B}/subscribers`;

test("returnTo beyaz liste", () => {
  assert.equal(safeReturnTo(B, `${B}/marketing?success=discount-created`), `${B}/marketing?success=discount-created`);
  assert.equal(safeReturnTo(B, `${B}/subscribers`), `${B}/subscribers`);
  assert.equal(safeReturnTo(B, `${B}/marketing`), `${B}/marketing`);
  for (const bad of ["https://evil.test", "//evil.test", `${B}/../../x`, "/dashboard/customers/c2/stores/s2/marketing", "", null, `${B}/orders`]) {
    assert.equal(safeReturnTo(B, bad), DEFAULT);
  }
});

test("returnTo: ek kenar durumlar", () => {
  assert.equal(safeReturnTo(B, undefined), DEFAULT);
  assert.equal(safeReturnTo(B, 42), DEFAULT);
  assert.equal(safeReturnTo(B, {}), DEFAULT);
  // Ön ek yol sınırında eşleşmeli.
  assert.equal(safeReturnTo(B, `${B}/marketingx`), DEFAULT);
  assert.equal(safeReturnTo(B, `${B}/subscribers/extra`), DEFAULT);
  // Kaçış denemeleri.
  assert.equal(safeReturnTo(B, `${B}/marketing?next=https://evil.test`), DEFAULT);
  assert.equal(safeReturnTo(B, `${B}/marketing?x=//evil.test`), DEFAULT);
  assert.equal(safeReturnTo(B, `${B}/marketing?x=..`), DEFAULT);
  assert.equal(safeReturnTo(B, `${B}\\marketing`), DEFAULT);
  assert.equal(safeReturnTo(B, `${B}/marketing?x=a\\b`), DEFAULT);
  // Kırpılır.
  assert.equal(safeReturnTo(B, `  ${B}/marketing  `), `${B}/marketing`);
});

test("alıcı seçici", () => {
  assert.deepEqual(recipientToFormFields("sc:3f1e2d4c-1111-4222-8333-444455556666"), {
    targetKind: "registered",
    storeCustomerId: "3f1e2d4c-1111-4222-8333-444455556666",
    guestEmail: "",
    guestPhone: "",
  });
  assert.deepEqual(recipientToFormFields("guest:ali@example.com"), { targetKind: "guest", storeCustomerId: "", guestEmail: "ali@example.com", guestPhone: "" });
  assert.deepEqual(recipientToFormFields("guest:05551234567"), { targetKind: "guest", storeCustomerId: "", guestEmail: "", guestPhone: "05551234567" });
  assert.equal(recipientToFormFields("sc:abc"), null);
  assert.equal(recipientToFormFields("x:1"), null);
});

test("alıcı seçici: ek kenar durumlar", () => {
  assert.deepEqual(recipientToFormFields("guest:+905551234567"), { targetKind: "guest", storeCustomerId: "", guestEmail: "", guestPhone: "+905551234567" });
  assert.equal(recipientToFormFields("guest:"), null);
  assert.equal(recipientToFormFields("guest:abc"), null);
  assert.equal(recipientToFormFields("guest:0555 123 45 67"), null);
  assert.equal(recipientToFormFields("sc:"), null);
  assert.equal(recipientToFormFields(""), null);
  assert.equal(recipientToFormFields("3f1e2d4c-1111-4222-8333-444455556666"), null);
});

test("indirim durumu ve etiketi", () => {
  const now = new Date("2026-11-29T12:00:00Z");
  const base = { is_active: true, value_type: "percentage" as const, value: 5, discount_type: "code" as const, code: "AVUEDPXD" };
  assert.equal(discountState({ ...base, expires_at: "2026-11-01" }, now), "expired");
  assert.equal(discountState({ ...base, expires_at: null }, now), "active");
  assert.equal(discountState({ ...base, is_active: false, expires_at: null }, now), "inactive");
  // Pasif olan, süresi dolmuş olsa da "devre dışı" görünür.
  assert.equal(discountState({ ...base, is_active: false, expires_at: "2026-11-01" }, now), "inactive");
  assert.equal(discountValueLabel({ value_type: "percentage", value: 5 }), "%5");
  assert.equal(discountValueLabel({ value_type: "fixed", value: 100 }), "₺100");
  assert.equal(discountValueLabel({ value_type: "fixed", value: 1500 }), `₺${(1500).toLocaleString("tr-TR")}`);
  assert.deepEqual(DISCOUNT_STATE_LABELS, { active: "Aktif", expired: "Süresi doldu", inactive: "Devre dışı" });
});
