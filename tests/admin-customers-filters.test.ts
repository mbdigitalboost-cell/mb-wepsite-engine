import assert from "node:assert/strict";
import { test } from "node:test";
import { activeCustomersTab, CUSTOMERS_TABS } from "../components/dashboard/customers/customers-filters.ts";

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
