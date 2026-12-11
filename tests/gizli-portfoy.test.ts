import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { clearFails, isBlocked, isUnlocked, normalizeCode, recordFail, tokenIfCodeValid } from "../lib/sites/belmonta/gizli-portfoy.ts";

/** [belmonta] Gizli portföy kodu — doğrulama, koda bağlı çerez, deneme sınırı (saf). */

const ENV = "GIZLI_PORTFOY_KODU";
afterEach(() => {
  delete process.env[ENV];
});

test("normalizeCode: büyük/küçük harf, boşluk ve tire yok sayılır", () => {
  assert.equal(normalizeCode("abcd-2345"), "ABCD2345");
  assert.equal(normalizeCode(" ab cd 23 45 "), "ABCD2345");
});

test("env yoksa ya da çok kısaysa kimse giremez (kapalı kalır)", () => {
  assert.equal(tokenIfCodeValid("ABCD2345"), null);
  process.env[ENV] = "AB1";
  assert.equal(tokenIfCodeValid("AB1"), null);
  assert.equal(isUnlocked("x"), false);
});

test("doğru kod çerez değeri verir, yanlış kod vermez", () => {
  process.env[ENV] = "ABCD-2345";
  const t = tokenIfCodeValid("abcd 2345");
  assert.ok(t && t.length === 64);
  assert.equal(tokenIfCodeValid("ABCD2346"), null);
  assert.equal(isUnlocked(t ?? undefined), true);
  assert.equal(isUnlocked(undefined), false);
  assert.equal(isUnlocked("0".repeat(64)), false);
});

test("kod değişince eski çerez geçersiz olur", () => {
  process.env[ENV] = "ABCD2345";
  const old = tokenIfCodeValid("ABCD2345") ?? undefined;
  assert.equal(isUnlocked(old), true);
  process.env[ENV] = "WXYZ6789";
  assert.equal(isUnlocked(old), false);
  assert.equal(isUnlocked(tokenIfCodeValid("WXYZ6789") ?? undefined), true);
});

test("5 yanlış denemeden sonra bloklanır, süre dolunca açılır, başarıda sıfırlanır", () => {
  const k = "ip-test";
  clearFails(k);
  const t0 = 1_000_000;
  for (let i = 0; i < 4; i++) recordFail(k, t0);
  assert.equal(isBlocked(k, t0), false);
  recordFail(k, t0);
  assert.equal(isBlocked(k, t0), true);
  assert.equal(isBlocked(k, t0 + 16 * 60 * 1000), false);
  recordFail(k, t0);
  clearFails(k);
  assert.equal(isBlocked(k, t0), false);
});
