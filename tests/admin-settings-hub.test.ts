import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSettingsHub, type SettingsHubInput } from "../components/dashboard/settings/settings-hub.ts";

/** Admin Yenileme Faz 5 — Ayarlar merkezi modeli (saf). Satır yalnız görünüştür; yetki sayfalardadır. */

const B = "/b";
const full: SettingsHubInput = {
  isAdmin: false,
  profile: { hasLogo: false, phone: null },
  seller: { legalName: "X", taxNumber: "1" },
  payment: { iyzicoActive: false, iyzicoMode: "sandbox", transferLast4: "4788" },
  shipping: { basitKargoConnected: true, fee: 250, freeThreshold: 2000 },
  general: { currency: "TRY", locale: "tr-TR", taxMode: "included" },
  returns: { enabled: false, windowDays: 14 },
  email: { fromEmail: "siparis@example.com" },
  legal: { total: 6, unreviewed: 6 },
  maintenance: { enabled: false },
};

test("bugünkü mağaza durumu", () => {
  const r = Object.fromEntries(buildSettingsHub(full, B).map((x) => [x.key, x.status]));
  assert.equal(r.profile, "Logo yok");
  assert.equal(r.seller, "Tamam");
  assert.equal(r.payment, "iyzico kapalı · Havale ••••4788");
  assert.equal(r.shipping, "Basit Kargo bağlı · ₺250 · ₺2.000 üstü ücretsiz");
  assert.equal(r.general, "TRY · tr-TR · Fiyata Dahil");
  assert.equal(r.returns, "Kapalı");
  assert.equal(r.legal, "6 metin · 6 hukukçu kontrolü bekliyor");
  assert.equal(r.email, "siparis@example.com");
  assert.equal(r.maintenance, "Kapalı");
  assert.equal(r.users, undefined); // admin değil
});

test("logo durumu: yüklü, tasarımla geliyor, yok", () => {
  const profileRow = (profile: SettingsHubInput["profile"]) => buildSettingsHub({ ...full, profile }, B).find((x) => x.key === "profile")!;
  const uploaded = profileRow({ hasLogo: true, hasFallbackLogo: true, phone: null });
  assert.equal(uploaded.status, "Logo yüklü"); // yüklenen logo, tasarım yedeğinden önce gelir
  assert.equal(uploaded.tone, "ok");
  const fallback = profileRow({ hasLogo: false, hasFallbackLogo: true, phone: null });
  assert.equal(fallback.status, "Logo var (tasarımla geliyor)");
  assert.equal(fallback.tone, "ok");
  const none = profileRow({ hasLogo: false, hasFallbackLogo: false, phone: null });
  assert.equal(none.status, "Logo yok");
  assert.equal(none.tone, "warn");
});

test("satır sırası, gruplar ve hedefler", () => {
  const rows = buildSettingsHub({ ...full, isAdmin: true }, B);
  assert.deepEqual(
    rows.map((x) => [x.key, x.group, x.href]),
    [
      ["profile", "Mağaza", "/b/profile"],
      ["seller", "Mağaza", "/b/seller"],
      ["users", "Mağaza", "/dashboard/users"],
      ["payment", "Satış", "/b/payment"],
      ["shipping", "Satış", "/b/shipping"],
      ["general", "Satış", "/b/settings/general"],
      ["returns", "Satış", "/b/settings/returns"],
      ["email", "Satış", "/b/settings/email"],
      ["legal", "Yasal ve sistem", "/b/legal"],
      ["maintenance", "Yasal ve sistem", "/b/settings/maintenance"],
    ],
  );
});

test("admin satırı ve okunamayan ayar", () => {
  const rows = buildSettingsHub({ ...full, isAdmin: true, payment: null }, B);
  assert.ok(rows.some((x) => x.key === "users" && x.href === "/dashboard/users"));
  const p = rows.find((x) => x.key === "payment")!;
  assert.equal(p.status, "—");
  assert.equal(p.tone, "unknown");
});

test("hiçbir ayar okunamazsa bütün satırlar — gösterir, liste eksilmez", () => {
  const rows = buildSettingsHub({ isAdmin: false, profile: null, seller: null, payment: null, shipping: null, general: null, returns: null, email: null, legal: null, maintenance: null }, B);
  assert.equal(rows.length, 9);
  assert.ok(rows.every((x) => x.status === "—" && x.tone === "unknown"));
});

test("diğer durum metinleri", () => {
  const r = Object.fromEntries(
    buildSettingsHub(
      {
        ...full,
        profile: { hasLogo: true, phone: null },
        seller: { legalName: "X", taxNumber: " " },
        payment: { iyzicoActive: true, iyzicoMode: "live", transferLast4: null },
        shipping: { basitKargoConnected: false, fee: null, freeThreshold: null },
        general: { currency: "TRY", locale: "tr-TR", taxMode: "baska" },
        returns: { enabled: true, windowDays: 14 },
        email: { fromEmail: null },
        legal: { total: 6, unreviewed: 0 },
        maintenance: { enabled: true },
      },
      B,
    ).map((x) => [x.key, x]),
  );
  assert.equal(r.profile.status, "Logo yüklü");
  assert.equal(r.seller.status, "Eksik");
  assert.equal(r.payment.status, "iyzico açık (canlı) · Havale kapalı");
  assert.equal(r.shipping.status, "Basit Kargo bağlı değil");
  assert.equal(r.shipping.tone, "warn");
  assert.equal(r.general.status, "TRY · tr-TR · baska");
  assert.equal(r.returns.status, "Açık · 14 gün");
  assert.equal(r.email.status, "Ayarlanmadı");
  assert.equal(r.legal.status, "6 metin");
  assert.equal(r.maintenance.status, "Açık");
  assert.equal(r.maintenance.tone, "warn");
  const sandbox = buildSettingsHub({ ...full, payment: { iyzicoActive: true, iyzicoMode: "sandbox", transferLast4: null } }, B).find((x) => x.key === "payment")!;
  assert.equal(sandbox.status, "iyzico açık (test) · Havale kapalı");
});

test("hiçbir satırda gizli değer yok", () => {
  for (const row of buildSettingsHub(full, B)) assert.ok(!/TR\d{2}/.test(row.status));
});

test("model saf: ortak yol takma adı, React ya da sunucu istemcisi yok", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync(new URL("../components/dashboard/settings/settings-hub.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /from "react"|@\/|supabase/);
});
