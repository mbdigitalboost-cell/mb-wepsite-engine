import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  NEUTRAL_STORE_COLOR,
  buildSwitcherEntries,
  findCurrentEntry,
  type ShellStore,
  type ShellWebsite,
} from "../components/dashboard/shell/switcher-model.ts";

/** Admin Yenileme Faz 1 — müşteri/mağaza değiştirici modeli (saf). Örnek veriler uydurma, hiçbir gerçek siteye ait değil. */

const T: ShellStore = { storeId: "s-t", customerId: "c-t", customerName: "Müşteri T", storeName: "Mağaza T", siteUrl: "https://www.example-t.test", color: "#123456", pendingCount: 3 };
const EMPTY: ShellStore = { storeId: "s-e", customerId: "c-p", customerName: "Müşteri P", storeName: "Boş mağaza", siteUrl: null, color: null, pendingCount: 0 };
const P: ShellWebsite = { customerId: "c-p", customerName: "Müşteri P", domain: "www.example-p.test" };

test("admin: mağaza + site, sitesiz mağaza gizli", () => {
  const e = buildSwitcherEntries({ stores: [T, EMPTY], websites: [P] }, { allowedCustomerIds: "all", currentStoreId: null });
  // Faz 2b güncellemesi: admin listesinin sonunda ajansın SaaS uygulaması (Kârdayım) durur.
  assert.deepEqual(
    e.map((x) => x.key),
    ["store:s-t", "site:c-p", "app:karpanel"],
  );
  assert.equal(e[0].href, "/dashboard/customers/c-t/stores/s-t");
  assert.equal(e[0].sublabel, "example-t.test");
  assert.equal(e[0].color, "#123456");
  assert.equal(e[0].kind === "store" ? e[0].pendingCount : -1, 3);
  assert.equal(e[1].href, "/dashboard/customers/c-p");
  assert.equal(e[1].label, "Müşteri P");
  assert.equal(e[1].sublabel, "Kurumsal site · example-p.test");
});

test("sitesiz mağaza, içindeyken görünür ve nötr renkli", () => {
  const e = buildSwitcherEntries({ stores: [EMPTY], websites: [] }, { allowedCustomerIds: "all", currentStoreId: "s-e" });
  assert.deepEqual(
    e.map((x) => x.key),
    ["store:s-e", "app:karpanel"],
  );
  assert.equal(e[0].sublabel, "yayın sitesi yok");
  assert.equal(e[0].color, NEUTRAL_STORE_COLOR);
});

test("Kârdayım satırı: yalnız admin görür; /dashboard/karpanel altında 'şu anki' odur", () => {
  const admin = buildSwitcherEntries({ stores: [T], websites: [] }, { allowedCustomerIds: "all", currentStoreId: null });
  const app = admin.find((entry) => entry.kind === "app");
  assert.ok(app);
  assert.equal(app.href, "/dashboard/karpanel");
  assert.equal(findCurrentEntry(admin, "/dashboard/karpanel")?.key, "app:karpanel");
  assert.equal(findCurrentEntry(admin, "/dashboard/karpanel/t1")?.key, "app:karpanel");
  assert.equal(findCurrentEntry(admin, "/dashboard/karpanelx"), null);
  // Mağaza kullanıcısının listesine uygulama hiç gönderilmez.
  const member = buildSwitcherEntries({ stores: [T], websites: [] }, { allowedCustomerIds: ["c-t"], currentStoreId: null });
  assert.equal(member.some((entry) => entry.kind === "app"), false);
});

test("mağaza kullanıcısı başka müşteriyi görmez (veri gelse bile)", () => {
  const e = buildSwitcherEntries({ stores: [T, EMPTY], websites: [P] }, { allowedCustomerIds: ["c-t"], currentStoreId: null });
  assert.deepEqual(
    e.map((x) => x.key),
    ["store:s-t"],
  );
  // Başka müşterinin sitesiz mağazasının adresinde olsa bile satır verilmez.
  const inside = buildSwitcherEntries({ stores: [T, EMPTY], websites: [P] }, { allowedCustomerIds: ["c-t"], currentStoreId: "s-e" });
  assert.deepEqual(
    inside.map((x) => x.key),
    ["store:s-t"],
  );
  assert.deepEqual(buildSwitcherEntries({ stores: [T], websites: [P] }, { allowedCustomerIds: [], currentStoreId: null }), []);
});

test("findCurrentEntry adresten seçer; listede yoksa null", () => {
  const e = buildSwitcherEntries({ stores: [T], websites: [P] }, { allowedCustomerIds: "all", currentStoreId: null });
  assert.equal(findCurrentEntry(e, "/dashboard/customers/c-t/stores/s-t/orders")?.key, "store:s-t");
  assert.equal(findCurrentEntry(e, "/dashboard/customers/c-p/seo")?.key, "site:c-p");
  assert.equal(findCurrentEntry(e, "/dashboard/customers/c-p")?.key, "site:c-p");
  assert.equal(findCurrentEntry(e, "/dashboard/customers/c-x/stores/s-x"), null);
  assert.equal(findCurrentEntry(e, "/dashboard/users"), null);
  assert.equal(findCurrentEntry(e, "/dashboard/customers"), null);
  assert.equal(findCurrentEntry(e, "/dashboard/customers/new"), null);
});

test("mağaza değiştirince satır adrese göre değişir (sunucudan 'şu anki mağaza' gelmez)", () => {
  const U: ShellStore = { ...T, storeId: "s-u", customerId: "c-u", storeName: "Mağaza U", siteUrl: "https://example-u.test", color: null, pendingCount: 0 };
  const e = buildSwitcherEntries({ stores: [T, U], websites: [] }, { allowedCustomerIds: "all", currentStoreId: null });
  const first = findCurrentEntry(e, "/dashboard/customers/c-t/stores/s-t");
  const second = findCurrentEntry(e, "/dashboard/customers/c-u/stores/s-u/products");
  assert.equal(first?.label, "Mağaza T");
  assert.equal(second?.label, "Mağaza U");
  assert.equal(second?.color, NEUTRAL_STORE_COLOR);
  assert.equal(second?.kind === "store" ? second.pendingCount : -1, 0);
});

test("sıra: önce mağazalar sonra siteler, her grup Türkçe ada göre; müşteri başına tek site satırı", () => {
  const stores: ShellStore[] = [
    { ...T, storeId: "s-1", storeName: "Zeytin" },
    { ...T, storeId: "s-2", storeName: "Çınar" },
    { ...T, storeId: "s-3", storeName: "Ihlamur" },
  ];
  const websites: ShellWebsite[] = [
    { customerId: "c-2", customerName: "Şimşek", domain: null },
    { customerId: "c-1", customerName: "Akasya", domain: "https://akasya.example.test/" },
    { customerId: "c-1", customerName: "Akasya", domain: "ikinci.example.test" },
  ];
  const e = buildSwitcherEntries({ stores, websites }, { allowedCustomerIds: "all", currentStoreId: null });
  assert.deepEqual(
    e.map((x) => x.label),
    ["Çınar", "Ihlamur", "Zeytin", "Akasya", "Şimşek", "Kârdayım"],
  );
  assert.equal(e[3].sublabel, "Kurumsal site · akasya.example.test");
  assert.equal(e[4].sublabel, "Kurumsal site");
});

test("ortak kodda mağaza rengi ya da site adı sabit yazılmaz", () => {
  for (const file of ["switcher-model.ts", "load-shell-data.ts", "nav-model.ts"]) {
    const source = readFileSync(new URL(`../components/dashboard/shell/${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /#D95F00/i, file);
  }
  // Kabuk verisi kullanıcı oturumlu istemciyle okunur; service-role kullanılmaz.
  const loader = readFileSync(new URL("../components/dashboard/shell/load-shell-data.ts", import.meta.url), "utf8");
  assert.match(loader, /createSupabaseServerClient/);
  assert.doesNotMatch(loader, /createSupabaseAdminClient|service_role/i);
});
