import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activeCustomersTab,
  CUSTOMERS_TABS,
  customersHref,
  hideTestFromParams,
  rowMatchesTab,
  type CustomerRowFacts,
} from "../components/dashboard/customers/customers-filters.ts";

test("müşteri sekmeleri ve eski parametre", () => {
  assert.equal(activeCustomersTab({ indirim: "suresi-dolmus" }), "expired-discount");
  assert.equal(activeCustomersTab({ tab: "consent" }), "consent");
  assert.equal(activeCustomersTab({}), "all");
});

test("müşteri sekmeleri: bilinmeyen değer ve öncelik", () => {
  assert.equal(activeCustomersTab({ tab: "yok" }), "all");
  assert.equal(activeCustomersTab({ indirim: "baska" }), "all");
  assert.equal(activeCustomersTab({ tab: "guest", indirim: "suresi-dolmus" }), "guest");
  for (const t of CUSTOMERS_TABS) assert.equal(activeCustomersTab({ tab: t.key }), t.key);
});

test("müşteri sekmeleri: etiketler", () => {
  assert.deepEqual(
    CUSTOMERS_TABS.map((t) => [t.key, t.label]),
    [
      ["all", "Tümü"],
      ["registered", "Kayıtlı üyeler"],
      ["guest", "Misafir alıcılar"],
      ["consent", "Ticari ileti onayı verenler"],
      ["expired-discount", "Süresi dolmuş indirimi olanlar"],
    ],
  );
});

test("test alıcıları: varsayılan gizli, yalnız hideTest=0 gösterir", () => {
  assert.equal(hideTestFromParams({}), true);
  assert.equal(hideTestFromParams({ hideTest: "1" }), true);
  assert.equal(hideTestFromParams({ hideTest: "0" }), false);
});

test("müşteri bağlantıları: sekme ve hideTest=0 korunur", () => {
  const base = "/b/subscribers";
  assert.equal(customersHref(base, { tab: "all", hideTest: true }), base);
  assert.equal(customersHref(base, { tab: "guest", hideTest: true }), `${base}?tab=guest`);
  assert.equal(customersHref(base, { tab: "all", hideTest: false }), `${base}?hideTest=0`);
  assert.equal(customersHref(base, { tab: "consent", hideTest: false }), `${base}?tab=consent&hideTest=0`);
});

test("satır süzgeci: sekme anlamları", () => {
  const reg: CustomerRowFacts = { kind: "registered", consentGranted: true, hasExpiredDiscount: false };
  const guest: CustomerRowFacts = { kind: "guest", consentGranted: false, hasExpiredDiscount: true };
  assert.equal(rowMatchesTab("all", reg), true);
  assert.equal(rowMatchesTab("all", guest), true);
  assert.equal(rowMatchesTab("registered", reg), true);
  assert.equal(rowMatchesTab("registered", guest), false);
  assert.equal(rowMatchesTab("guest", guest), true);
  assert.equal(rowMatchesTab("guest", reg), false);
  assert.equal(rowMatchesTab("consent", reg), true);
  assert.equal(rowMatchesTab("consent", guest), false);
  assert.equal(rowMatchesTab("expired-discount", guest), true);
  assert.equal(rowMatchesTab("expired-discount", reg), false);
});
