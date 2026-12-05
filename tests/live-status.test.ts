import assert from "node:assert/strict";
import { test } from "node:test";
import { statusFindings, type FetchedPage } from "../lib/sites/live-status.ts";

/** Saglamlik 3 — canlı taramada HTTP durum kuralları (robots, sitemap, sayfalar, 404). */

const STORE = { key: "ornek-magaza", kind: "store" as const, canonicalOrigin: "https://magaza.example" };
const CORPORATE = { key: "ornek-kurumsal", kind: "corporate" as const, canonicalOrigin: "https://kurumsal.example" };
const PANEL = { key: "ornek-panel", kind: "panel" as const, canonicalOrigin: "https://panel.example" };
const SAAS = { key: "ornek-saas", kind: "saas" as const, canonicalOrigin: "https://saas.example" };

const ok = (url: string): FetchedPage => ({ url, status: 200, finalUrl: url });
const notFoundPage = (origin: string): FetchedPage => ({ url: `${origin}/yok`, status: 404, finalUrl: `${origin}/yok` });

function cleanInput(site: typeof STORE | typeof CORPORATE) {
  const origin = site.canonicalOrigin;
  return {
    site,
    robots: ok(`${origin}/robots.txt`),
    sitemap: ok(`${origin}/sitemap.xml`),
    sitemapPageCount: 3,
    pages: [ok(`${origin}/`), ok(`${origin}/urunler`), ok(`${origin}/iletisim`)],
    notFound: notFoundPage(origin),
  };
}

test("temiz mağaza: robots/sitemap 200, sayfalar 200 ve yönlendirmesiz, 404 sayfası 404 -> bulgu yok", () => {
  assert.deepEqual(statusFindings(cleanInput(STORE)), []);
});

test("temiz kurumsal site: aynı kurallar, bulgu yok", () => {
  assert.deepEqual(statusFindings(cleanInput(CORPORATE)), []);
});

test("temiz panel: kök sayfa girişe yönlenip sonunda 200 verir; robots/sitemap/404 için kural yok", () => {
  const origin = PANEL.canonicalOrigin;
  const login: FetchedPage = { url: `${origin}/`, status: 200, finalUrl: `${origin}/login` };
  const findings = statusFindings({
    site: PANEL,
    robots: { url: `${origin}/robots.txt`, status: 200, finalUrl: `${origin}/login` },
    sitemap: { url: `${origin}/sitemap.xml`, status: 200, finalUrl: `${origin}/login` },
    sitemapPageCount: 0,
    pages: [login],
    notFound: { url: `${origin}/yok`, status: 200, finalUrl: `${origin}/login` },
  });
  assert.deepEqual(findings, []);
});

test("sondaki / farkı ve sorgu: yalnız yol+sorgu karşılaştırılır", () => {
  const input = cleanInput(STORE);
  input.pages = [
    { url: "https://magaza.example/urunler", status: 200, finalUrl: "https://magaza.example/urunler/" },
    { url: "https://magaza.example/ara?q=a", status: 200, finalUrl: "https://magaza.example/ara?q=a" },
  ];
  assert.deepEqual(statusFindings(input), []);
});

test("robots 200 değilse (0 dahil) durum bulgusu", () => {
  for (const status of [404, 500, 0]) {
    const input = cleanInput(STORE);
    input.robots = { url: "https://magaza.example/robots.txt", status, finalUrl: "https://magaza.example/robots.txt" };
    const findings = statusFindings(input);
    assert.equal(findings.length, 1, String(status));
    assert.equal(findings[0].kind, "durum");
    assert.equal(findings[0].url, "https://magaza.example/robots.txt");
    assert.ok(findings[0].detail.includes("robots"), findings[0].detail);
  }
});

test("sitemap 200 değilse (0 dahil) durum bulgusu", () => {
  for (const status of [404, 500, 0]) {
    const input = cleanInput(CORPORATE);
    input.sitemap = { url: "https://kurumsal.example/sitemap.xml", status, finalUrl: "https://kurumsal.example/sitemap.xml" };
    input.sitemapPageCount = 0;
    input.pages = [];
    const findings = statusFindings(input);
    assert.equal(findings.length, 1, String(status));
    assert.equal(findings[0].kind, "durum");
    assert.ok(findings[0].detail.includes("sitemap"), findings[0].detail);
  }
});

test("sitemap 200 ama 0 sayfa içeriyorsa durum bulgusu", () => {
  const input = cleanInput(STORE);
  input.sitemapPageCount = 0;
  input.pages = [];
  const findings = statusFindings(input);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].kind, "durum");
  assert.ok(findings[0].detail.includes("0 sayfa"), findings[0].detail);
});

test("sitemap sayfası 404 ve 500: her biri ayrı bulgu", () => {
  const input = cleanInput(STORE);
  input.pages = [
    ok("https://magaza.example/"),
    { url: "https://magaza.example/silinmis", status: 404, finalUrl: "https://magaza.example/silinmis" },
    { url: "https://magaza.example/bozuk", status: 500, finalUrl: "https://magaza.example/bozuk" },
  ];
  const findings = statusFindings(input);
  assert.equal(findings.length, 2);
  assert.deepEqual(findings.map((finding) => finding.url), ["https://magaza.example/silinmis", "https://magaza.example/bozuk"]);
  assert.ok(findings[0].detail.includes("404"));
  assert.ok(findings[1].detail.includes("500"));
});

test("sitemap sayfası aynı sitede başka adrese yönleniyorsa 'sitemap güncel adresi listelemiyor' bulgusu", () => {
  const input = cleanInput(STORE);
  input.pages = [{ url: "https://magaza.example/eski-urun", status: 200, finalUrl: "https://magaza.example/yeni-urun" }];
  const findings = statusFindings(input);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].kind, "durum");
  assert.equal(findings[0].url, "https://magaza.example/eski-urun");
  assert.ok(findings[0].detail.includes("sitemap güncel adresi listelemiyor"), findings[0].detail);
  assert.ok(findings[0].detail.includes("https://magaza.example/yeni-urun"), findings[0].detail);
});

test("sorgu parametresi farkı da yönlendirme sayılır", () => {
  const input = cleanInput(STORE);
  input.pages = [{ url: "https://magaza.example/ara?q=a", status: 200, finalUrl: "https://magaza.example/ara" }];
  const findings = statusFindings(input);
  assert.equal(findings.length, 1);
  assert.ok(findings[0].detail.includes("sitemap güncel adresi listelemiyor"));
});

test("başka host'a yönlenme burada sayılmaz (script bunu 'adres' bulgusu olarak raporlar)", () => {
  const input = cleanInput(STORE);
  input.pages = [{ url: "https://magaza.example/x", status: 200, finalUrl: "https://baska.example/x" }];
  assert.deepEqual(statusFindings(input), []);
});

test("indirilemeyen sayfa (status 0) ve 404 sayfası burada tekrar sayılmaz ('erişim' bulgusu zaten var)", () => {
  const input = cleanInput(STORE);
  input.pages = [{ url: "https://magaza.example/x", status: 0, finalUrl: "https://magaza.example/x" }];
  input.notFound = { url: "https://magaza.example/yok", status: 0, finalUrl: "https://magaza.example/yok" };
  assert.deepEqual(statusFindings(input), []);
});

test("yumuşak 404: bulunmayan sayfa 200 dönerse bulgu", () => {
  const input = cleanInput(STORE);
  input.notFound = { url: "https://magaza.example/yok", status: 200, finalUrl: "https://magaza.example/yok" };
  const findings = statusFindings(input);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].kind, "durum");
  assert.ok(findings[0].detail.includes("yumuşak 404"), findings[0].detail);
});

test("bulunmayan sayfa 500 dönerse de bulgu (404 beklenir)", () => {
  const input = cleanInput(CORPORATE);
  input.notFound = { url: "https://kurumsal.example/yok", status: 500, finalUrl: "https://kurumsal.example/yok" };
  const findings = statusFindings(input);
  assert.equal(findings.length, 1);
  assert.ok(findings[0].detail.includes("404"), findings[0].detail);
});

test("saas: robots+sitemap 200, sayfalar 200, gerçek 404 → bulgu yok", () => {
  // 2026-12-05: tanıtım sayfası gelince saas aramaya açıldı; artık mağaza ve
  // kurumsal siteler gibi robots + sitemap denetimine girer.
  const origin = SAAS.canonicalOrigin;
  const findings = statusFindings({
    site: SAAS,
    robots: ok(`${origin}/robots.txt`),
    sitemap: ok(`${origin}/sitemap.xml`),
    sitemapPageCount: 2,
    pages: [ok(`${origin}/`), ok(`${origin}/uye-ol`)],
    notFound: notFoundPage(origin),
  });
  assert.deepEqual(findings, []);
});

test("saas: sitemap 404 ya da boşsa bulgu (önceden saas'ta bu kural yoktu)", () => {
  const origin = SAAS.canonicalOrigin;
  const base = {
    site: SAAS,
    robots: ok(`${origin}/robots.txt`),
    pages: [ok(`${origin}/`)],
    notFound: notFoundPage(origin),
  };
  const missing = statusFindings({
    ...base,
    sitemap: { url: `${origin}/sitemap.xml`, status: 404, finalUrl: `${origin}/sitemap.xml` },
    sitemapPageCount: 0,
  });
  assert.equal(missing.length, 1);
  assert.ok(missing[0].detail.includes("sitemap.xml"), missing[0].detail);

  const empty = statusFindings({ ...base, sitemap: ok(`${origin}/sitemap.xml`), sitemapPageCount: 0 });
  assert.equal(empty.length, 1);
  assert.ok(empty[0].detail.includes("0 sayfa"), empty[0].detail);
});

test("saas: sayfa 200 değilse ve yumuşak 404'te bulgu", () => {
  const origin = SAAS.canonicalOrigin;
  const base = {
    site: SAAS,
    robots: ok(`${origin}/robots.txt`),
    sitemap: ok(`${origin}/sitemap.xml`),
    sitemapPageCount: 1,
    notFound: notFoundPage(origin),
  };
  const broken = statusFindings({ ...base, pages: [{ url: `${origin}/`, status: 500, finalUrl: `${origin}/` }] });
  assert.equal(broken.length, 1);
  assert.ok(broken[0].detail.includes("500"), broken[0].detail);

  const soft404 = statusFindings({
    ...base,
    pages: [ok(`${origin}/`)],
    notFound: { url: `${origin}/yok`, status: 200, finalUrl: `${origin}/yok` },
  });
  assert.equal(soft404.length, 1);
  assert.ok(soft404[0].detail.includes("yumuşak 404"), soft404[0].detail);
});

test("panel: kök sayfa sonunda 200 değilse bulgu; yönlendirme bulgu değil", () => {
  const origin = PANEL.canonicalOrigin;
  const base = {
    site: PANEL,
    robots: ok(`${origin}/robots.txt`),
    sitemap: ok(`${origin}/sitemap.xml`),
    sitemapPageCount: 0,
    notFound: notFoundPage(origin),
  };
  const broken = statusFindings({ ...base, pages: [{ url: `${origin}/`, status: 500, finalUrl: `${origin}/` }] });
  assert.equal(broken.length, 1);
  assert.equal(broken[0].kind, "durum");
  assert.ok(broken[0].detail.includes("500"));
  const redirected = statusFindings({ ...base, pages: [{ url: `${origin}/`, status: 200, finalUrl: `${origin}/login` }] });
  assert.deepEqual(redirected, []);
});

test("panel: robots ve sitemap 404 olsa da bulgu yok (panelin gerçek sitemap'i yok)", () => {
  const origin = PANEL.canonicalOrigin;
  const findings = statusFindings({
    site: PANEL,
    robots: { url: `${origin}/robots.txt`, status: 404, finalUrl: `${origin}/robots.txt` },
    sitemap: { url: `${origin}/sitemap.xml`, status: 404, finalUrl: `${origin}/sitemap.xml` },
    sitemapPageCount: 0,
    pages: [ok(`${origin}/`)],
    notFound: { url: `${origin}/yok`, status: 200, finalUrl: `${origin}/login` },
  });
  assert.deepEqual(findings, []);
});
