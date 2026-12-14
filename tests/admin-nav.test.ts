import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAgencyNav, buildKarpanelNav, buildStoreNav, findActiveKey, isKarpanelPath, isSubActive, parseStoreScope } from "../components/dashboard/shell/nav-model.ts";
import { buildSettingsHub, type SettingsHubInput } from "../components/dashboard/settings/settings-hub.ts";

/** Admin Yenileme Faz 1 — menü modeli (saf). Menü yalnız görünüştür; yetki kontrolü sayfalardadır. */

const B = "/dashboard/customers/c1/stores/s1";

test("parseStoreScope: mağaza adresi ve alt sayfaları", () => {
  assert.deepEqual(parseStoreScope(`${B}/orders/abc`), { customerId: "c1", storeId: "s1", base: B });
  assert.deepEqual(parseStoreScope(B), { customerId: "c1", storeId: "s1", base: B });
  assert.equal(parseStoreScope("/dashboard/customers/c1"), null);
  assert.equal(parseStoreScope("/dashboard/customers/c1/stores"), null);
  assert.equal(parseStoreScope("/dashboard/stores"), null);
});

const HUB_INPUT: SettingsHubInput = { isAdmin: false, profile: null, seller: null, payment: null, shipping: null, general: null, returns: null, email: null, legal: null, maintenance: null };

test("eski menüdeki her ekran menüde ya da Ayarlar merkezinde var", () => {
  // `/branding` bilinçli olarak yok: mağaza tasarımı o renkleri okumuyor (Faz 5).
  // Sayfa silinmedi; "Mağaza bilgileri" sayfasındaki bağlantıdan açılır.
  const OLD = ["", "/orders", "/returns", "/sales-report", "/products", "/categories", "/brands", "/profile", "/settings", "/navigation", "/homepage", "/subscribers", "/shipping", "/payment", "/legal", "/seller", "/tracking"];
  const hrefs = [...buildStoreNav(B).flatMap((i) => [i.href, ...i.subs.map((s) => s.href)]), ...buildSettingsHub(HUB_INPUT, B).map((r) => r.href)].map((h) => h.split("?")[0]);
  for (const p of OLD) assert.ok(hrefs.includes(B + p), `eksik: ${p || "(ana sayfa)"}`);
  assert.ok(!hrefs.includes(`${B}/branding`));
  // Mağaza kullanıcısına (admin değil) da bütün ayar ekranları merkezden açılır.
  for (const p of ["/profile", "/seller", "/payment", "/shipping", "/legal"]) assert.ok(buildSettingsHub(HUB_INPUT, B).some((r) => r.href === B + p), `merkezde eksik: ${p}`);
});

test("Faz 5: Ayarlar'ın alt öğesi yok; Mağaza vitrini dört alt öğeli", () => {
  const nav = buildStoreNav(B);
  assert.deepEqual(nav.find((i) => i.key === "settings")!.subs, []);
  assert.deepEqual(nav.find((i) => i.key === "storefront")!.subs, [
    { label: "Ana sayfa düzeni", href: `${B}/homepage` },
    { label: "Menü", href: `${B}/navigation` },
    { label: "Vitrin metinleri", href: `${B}/storefront-texts` },
    { label: "Logo ve iletişim", href: `${B}/profile` },
  ]);
  assert.equal(findActiveKey(nav, `${B}/storefront-texts`), "storefront");
  assert.equal(findActiveKey(nav, `${B}/branding`), "storefront");
  for (const p of ["/settings", "/settings/email", "/settings/general", "/profile", "/seller", "/payment", "/shipping", "/legal/returns"]) assert.equal(findActiveKey(nav, B + p), "settings", p);
});

test("menü sırası ve Ayarlar en altta", () => {
  const nav = buildStoreNav(B);
  assert.deepEqual(
    nav.map((i) => i.key),
    ["home", "orders", "products", "customers", "marketing", "reports", "storefront", "settings"],
  );
  assert.equal(nav.at(-1)!.placement, "bottom");
  assert.ok(nav.slice(0, -1).every((i) => i.placement === "main"));
  assert.equal(nav.find((i) => i.key === "orders")!.badge, "pendingOrders");
  assert.ok(nav.filter((i) => i.key !== "orders").every((i) => i.badge === undefined));
});

test("findActiveKey", () => {
  const nav = buildStoreNav(B);
  assert.equal(findActiveKey(nav, B), "home");
  assert.equal(findActiveKey(nav, `${B}/orders/xyz`), "orders");
  assert.equal(findActiveKey(nav, `${B}/returns`), "orders");
  assert.equal(findActiveKey(nav, `${B}/products/import`), "products");
  assert.equal(findActiveKey(nav, `${B}/payment`), "settings");
  assert.equal(findActiveKey(nav, `${B}/unknown`), null);
  // Ön ek yalnız yol sınırında eşleşir ("/orders-eski" siparişler değildir).
  assert.equal(findActiveKey(nav, `${B}/orders-eski`), null);
});

test("ajans menüsü: admin ve mağaza kullanıcısı", () => {
  assert.deepEqual(
    buildAgencyNav(true).map((i) => i.href),
    ["/dashboard", "/dashboard/customers", "/dashboard/stores", "/dashboard/websites", "/dashboard/belmonta", "/dashboard/users", "/dashboard/settings"],
  );
  assert.deepEqual(
    buildAgencyNav(false).map((i) => i.href),
    ["/dashboard", "/dashboard/settings"],
  );
  assert.equal(findActiveKey(buildAgencyNav(true), "/dashboard/customers/c1"), "agency-customers");
  assert.equal(findActiveKey(buildAgencyNav(true), "/dashboard"), "overview");
  assert.equal(findActiveKey(buildAgencyNav(true), "/dashboard/settings/mfa"), "settings");
  assert.equal(buildAgencyNav(true).at(-1)!.placement, "bottom");
  assert.equal(buildAgencyNav(false).at(-1)!.placement, "bottom");
});

test("Kârdayım menüsü: değiştiriciden girilince kendi menüsü (ajans menüsünde yok)", () => {
  assert.deepEqual(
    buildKarpanelNav().map((i) => i.href),
    ["/dashboard/karpanel", "/dashboard/karpanel/requests", "/dashboard/karpanel/settings"],
  );
  assert.equal(isKarpanelPath("/dashboard/karpanel"), true);
  assert.equal(isKarpanelPath("/dashboard/karpanel/t1"), true);
  assert.equal(isKarpanelPath("/dashboard/karpanelx"), false);
  const nav = buildKarpanelNav();
  assert.equal(findActiveKey(nav, "/dashboard/karpanel"), "karpanel-customers");
  assert.equal(findActiveKey(nav, "/dashboard/karpanel/new"), "karpanel-customers");
  assert.equal(findActiveKey(nav, "/dashboard/karpanel/t1"), "karpanel-customers");
  assert.equal(findActiveKey(nav, "/dashboard/karpanel/requests"), "karpanel-requests");
  assert.equal(findActiveKey(nav, "/dashboard/karpanel/settings"), "karpanel-settings");
  assert.equal(nav.at(-1)!.placement, "bottom");
});

test("alt menü: aktif alt öğe yola ve (varsa) filtre parametresine göre", () => {
  const orders = buildStoreNav(B).find((i) => i.key === "orders")!;
  const [returns, shipped] = orders.subs;
  assert.equal(isSubActive(returns, `${B}/returns`, ""), true);
  assert.equal(isSubActive(returns, `${B}/returns/r1`, ""), true);
  assert.equal(isSubActive(returns, `${B}/orders`, ""), false);
  // "Kargo takibi" siparişler sayfasının filtresidir: yalnız status=shipped iken aktif.
  assert.equal(isSubActive(shipped, `${B}/orders`, "status=shipped"), true);
  assert.equal(isSubActive(shipped, `${B}/orders`, "?status=shipped&from=2026-01-01"), true);
  assert.equal(isSubActive(shipped, `${B}/orders`, ""), false);
  assert.equal(isSubActive(shipped, `${B}/orders`, "status=pending"), false);
});

test("menü modelinde site adı, alan adı ya da ikon kütüphanesi yok (saf)", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../components/dashboard/shell/nav-model.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /lucide-react|from "react"|@\//);
});

test("Faz 6: Pazarlama indirimlere gider, Meta/Google kodları alt öğede adıyla görünür", () => {
  const m = buildStoreNav("/b").find((i) => i.key === "marketing")!;
  assert.equal(m.href, "/b/marketing");
  assert.deepEqual(m.subs, [
    { label: "İndirimler", href: "/b/marketing" },
    { label: "Meta ve Google reklam kodları", href: "/b/tracking" },
  ]);
  assert.deepEqual(m.matchPrefixes, ["/b/marketing", "/b/tracking"]);
  const nav = buildStoreNav("/b");
  assert.equal(findActiveKey(nav, "/b/marketing"), "marketing");
  assert.equal(findActiveKey(nav, "/b/tracking"), "marketing");
});
