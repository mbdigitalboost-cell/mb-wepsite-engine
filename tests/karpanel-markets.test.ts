import test from "node:test";
import assert from "node:assert/strict";
import {
  KARPANEL_DEFAULT_MARKET,
  KARPANEL_MARKETS,
  KARPANEL_MARKET_KEYS,
  isKarpanelMarketKey,
  karpanelMarket,
  karpanelMarketLabel,
} from "../lib/sites/karpanel/markets.ts";

/**
 * [karpanel] Pazar listesi (kullanıcı kararı 2026-12-05: TR + ABD + Avrupa).
 * Buradaki anahtarlar veritabanındaki check kısıtıyla ve 0072 göçündeki
 * `pazar_varsayimlari` kaydıyla AYNI olmak zorunda.
 */

test("anahtarlar veritabanı kısıtıyla aynı: tr, us, eu", () => {
  assert.deepEqual([...KARPANEL_MARKET_KEYS], ["tr", "us", "eu"]);
  assert.deepEqual(KARPANEL_MARKETS.map((market) => market.key), ["tr", "us", "eu"]);
});

test("varsayılan Türkiye ve listede var", () => {
  assert.equal(KARPANEL_DEFAULT_MARKET, "tr");
  assert.ok(KARPANEL_MARKETS.some((market) => market.key === KARPANEL_DEFAULT_MARKET));
});

test("her pazarın en az bir ülke kodu, bir para birimi ve açıklaması var", () => {
  for (const market of KARPANEL_MARKETS) {
    assert.ok(market.countries.length > 0, `${market.key}: ülke kodu yok`);
    for (const code of market.countries) {
      assert.match(code, /^[A-Z]{2}$/, `${market.key}: "${code}" iki harfli ISO kodu değil`);
    }
    assert.ok(market.label.length > 0, `${market.key}: etiket boş`);
    assert.ok(market.hint.length > 0, `${market.key}: açıklama boş`);
    assert.ok(["TRY", "USD", "EUR"].includes(market.currency));
  }
});

test("ülke kodları pazarlar arasında çakışmaz", () => {
  const seen = new Set<string>();
  for (const market of KARPANEL_MARKETS) {
    for (const code of market.countries) {
      assert.ok(!seen.has(code), `${code} birden fazla pazarda`);
      seen.add(code);
    }
  }
});

test("bilinmeyen ya da eksik değer varsayılana düşer (eski kayıtlar market'siz)", () => {
  assert.equal(karpanelMarket(null).key, "tr");
  assert.equal(karpanelMarket(undefined).key, "tr");
  assert.equal(karpanelMarket("yok").key, "tr");
  assert.equal(karpanelMarketLabel(null), "Türkiye");
  assert.equal(karpanelMarketLabel("us"), "ABD");
});

test("isKarpanelMarketKey yalnız gerçek anahtarlara evet der", () => {
  assert.equal(isKarpanelMarketKey("eu"), true);
  assert.equal(isKarpanelMarketKey("EU"), false);
  assert.equal(isKarpanelMarketKey(""), false);
  assert.equal(isKarpanelMarketKey(null), false);
});
