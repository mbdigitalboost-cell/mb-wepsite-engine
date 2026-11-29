import assert from "node:assert/strict";
import { test } from "node:test";
import { siteKeyForDeploymentEnvironment } from "../lib/sites/deployment-site.ts";
import { SITES } from "../lib/sites/registry.ts";

/** Saglamlik 3 — Vercel ortam adindan site anahtari (yayin sonrasi check:live icin). */

const EN_DASH = "–";

test("gercek Vercel production ortam adlari site anahtarina eslenir", () => {
  assert.equal(siteKeyForDeploymentEnvironment(`Production ${EN_DASH} mb-digital-boost-web-panel`), "panel");
  assert.equal(siteKeyForDeploymentEnvironment(`Production ${EN_DASH} taktikalp46-store`), "taktikalp46");
  assert.equal(siteKeyForDeploymentEnvironment(`Production ${EN_DASH} petra-muhendislik`), "petra");
});

test("Preview ortamlari null doner", () => {
  assert.equal(siteKeyForDeploymentEnvironment(`Preview ${EN_DASH} mb-digital-boost-web-panel`), null);
  assert.equal(siteKeyForDeploymentEnvironment(`Preview ${EN_DASH} taktikalp46-store`), null);
  assert.equal(siteKeyForDeploymentEnvironment("Preview"), null);
});

test("bilinmeyen proje, bos ve bozuk metinler null doner", () => {
  assert.equal(siteKeyForDeploymentEnvironment(`Production ${EN_DASH} baska-proje`), null);
  assert.equal(siteKeyForDeploymentEnvironment(`Production ${EN_DASH} taktikalp46-store-eski`), null);
  assert.equal(siteKeyForDeploymentEnvironment(`Production ${EN_DASH} `), null);
  assert.equal(siteKeyForDeploymentEnvironment("Production"), null);
  assert.equal(siteKeyForDeploymentEnvironment(""), null);
  assert.equal(siteKeyForDeploymentEnvironment("   "), null);
  assert.equal(siteKeyForDeploymentEnvironment("taktikalp46-store"), null);
  assert.equal(siteKeyForDeploymentEnvironment(`Staging ${EN_DASH} taktikalp46-store`), null);
  assert.equal(siteKeyForDeploymentEnvironment(`Productions ${EN_DASH} taktikalp46-store`), null);
  assert.equal(siteKeyForDeploymentEnvironment(`production ${EN_DASH} taktikalp46-store`), null);
  assert.equal(siteKeyForDeploymentEnvironment(undefined as unknown as string), null);
});

test("tire biciminde ve bosluklarda toleransli, kelime ve proje adinda siki", () => {
  assert.equal(siteKeyForDeploymentEnvironment("Production - taktikalp46-store"), "taktikalp46");
  assert.equal(siteKeyForDeploymentEnvironment("Production — taktikalp46-store"), "taktikalp46");
  assert.equal(siteKeyForDeploymentEnvironment(`  Production   ${EN_DASH}   taktikalp46-store  `), "taktikalp46");
  assert.equal(siteKeyForDeploymentEnvironment(`Production ${EN_DASH} TAKTIKALP46-STORE`), null);
});

test("her sitenin vercelProject degeri dolu ve benzersiz; eslesme kayittan uretilir", () => {
  const projects = SITES.map((site) => site.vercelProject);
  for (const project of projects) assert.match(project, /^[a-z0-9-]+$/);
  assert.equal(new Set(projects).size, SITES.length);
  for (const site of SITES) {
    assert.equal(siteKeyForDeploymentEnvironment(`Production ${EN_DASH} ${site.vercelProject}`), site.key);
  }
});
