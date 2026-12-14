import assert from "node:assert/strict";
import { test } from "node:test";
import { parseYouTubeUrl, youtubeEmbedUrl, youtubeThumbnailUrl } from "../lib/commerce/youtube.ts";
import { productFormSchema } from "../lib/validation/product.ts";

const ID = "aqz-KE-bpKQ";

test("desteklenen biçimler aynı kimliği ve temiz bağlantıyı verir", () => {
  for (const raw of [
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s&list=PL123`,
    `http://m.youtube.com/watch?feature=share&v=${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `youtu.be/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}?rel=0`,
    `  https://www.youtube.com/watch?v=${ID}  `,
  ]) {
    assert.deepEqual(parseYouTubeUrl(raw), { id: ID, isShort: false, url: `https://www.youtube.com/watch?v=${ID}` }, raw);
  }
});

test("Shorts bağlantısı dikey sayılır ve Shorts biçiminde saklanır", () => {
  for (const raw of [`https://www.youtube.com/shorts/${ID}`, `https://m.youtube.com/shorts/${ID}?feature=share`, `youtube.com/shorts/${ID}/`]) {
    assert.deepEqual(parseYouTubeUrl(raw), { id: ID, isShort: true, url: `https://www.youtube.com/shorts/${ID}` }, raw);
  }
});

test("geçersiz bağlantılar reddedilir", () => {
  for (const raw of [
    "",
    "   ",
    "merhaba",
    "https://vimeo.com/123456789",
    "https://www.youtube.com/",
    "https://www.youtube.com/watch?v=kisa",
    `https://www.youtube.com/watch?v=${ID}x`,
    "https://www.youtube.com/channel/UC1234567890",
    `https://evil.com/watch?v=${ID}`,
    `https://youtube.com.evil.com/watch?v=${ID}`,
    `javascript:alert(1)//youtu.be/${ID}`,
    null,
    undefined,
  ]) {
    assert.equal(parseYouTubeUrl(raw as string), null, String(raw));
  }
});

test("küçük resim ve gömme adresleri", () => {
  assert.equal(youtubeThumbnailUrl(ID), `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
  assert.equal(youtubeEmbedUrl(ID), `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0&modestbranding=1&playsinline=1`);
});

const baseProduct = { name: "Ürün", slug: "urun", sku: "T-1", models: [], price: 10, stock: 1 };

test("ürün şeması: geçersiz video bağlantısı panel hatası verir, boş ve geçerli kabul", () => {
  const bad = productFormSchema.safeParse({ ...baseProduct, videoUrl: "https://vimeo.com/1" });
  assert.equal(bad.success, false);
  assert.equal(bad.error?.issues[0]?.message, "Geçerli bir YouTube video bağlantısı girin");
  assert.deepEqual(bad.error?.issues[0]?.path, ["videoUrl"]);

  assert.equal(productFormSchema.safeParse({ ...baseProduct, videoUrl: "" }).success, true);
  assert.equal(productFormSchema.safeParse({ ...baseProduct }).success, true);
  const good = productFormSchema.safeParse({ ...baseProduct, videoUrl: `https://youtu.be/${ID}` });
  assert.equal(good.success, true);
  assert.equal(good.data?.videoUrl, `https://www.youtube.com/watch?v=${ID}`);
});
