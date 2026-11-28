import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAgencyNav, buildStoreNav, findActiveKey, isSubActive, parseStoreScope } from "../components/dashboard/shell/nav-model.ts";

/** Admin Yenileme Faz 1 — menü modeli (saf). Menü yalnız görünüştür; yetki kontrolü sayfalardadır. */

const B = "/dashboard/customers/c1/stores/s1";

test("parseStoreScope: mağaza adresi ve alt sayfaları", () => {
  assert.deepEqual(parseStoreScope(`${B}/orders/abc`), { customerId: "c1", storeId: "s1", base: B });
  assert.deepEqual(parseStoreScope(B), { customerId: "c1", storeId: "s1", base: B });
  assert.equal(parseStoreScope("/dashboard/customers/c1"), null);
  assert.equal(parseStoreScope("/dashboard/customers/c1/stores"), null);
  assert.equal(parseStoreScope("/dashboard/stores"), null);
});

test("eski menüdeki her ekran yeni menüde var", () => {
  const OLD = ["", "/orders", "/returns", "/sales-report", "/products", "/categories", "/brands", "/profile", "/settings", "/navigation", "/homepage", "/branding", "/subscribers", "/shipping", "/payment", "/legal", "/seller", "/tracking"];
  const hrefs = buildStoreNav(B)
    .flatMap((i) => [i.href, ...i.subs.map((s) => s.href)])
    .map((h) => h.split("?")[0]);
  for (const p of OLD) assert.ok(hrefs.includes(B + p), `eksik: ${p || "(ana sayfa)"}`);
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
    ["/dashboard", "/dashboard/customers", "/dashboard/stores", "/dashboard/websites", "/dashboard/users", "/dashboard/settings"],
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
  // Ana öğeyle aynı adresi taşıyan alt öğe (Genel ayarlar) yalnız tam adreste aktif.
  const settings = buildStoreNav(B).find((i) => i.key === "settings")!;
  const general = settings.subs.find((s) => s.href === `${B}/settings`)!;
  assert.equal(isSubActive(general, `${B}/settings`, ""), true);
  assert.equal(isSubActive(general, `${B}/payment`, ""), false);
});

test("menü modelinde site adı, alan adı ya da ikon kütüphanesi yok (saf)", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../components/dashboard/shell/nav-model.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /lucide-react|from "react"|@\//);
});

test("Meta/Google kodları menüde adıyla görünür", () => {
  const m = buildStoreNav("/b").find((i) => i.key === "marketing")!;
  assert.deepEqual(m.subs, [{ label: "Meta ve Google reklam kodları", href: "/b/tracking" }]);
  assert.equal(m.href, "/b/tracking");
});
