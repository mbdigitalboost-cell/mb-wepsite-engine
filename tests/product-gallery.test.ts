import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activeGalleryImage,
  galleryImageAlt,
  galleryImages,
  imageIdForSelection,
  type GalleryImageLike,
} from "../lib/commerce/gallery-selection.ts";
import { productImageFileName, productImagePath, slugifyImageLabel } from "../lib/commerce/product-image-path.ts";

/** Vitrin V4 A.2 — galeri asla daralmaz, seçim yalnız ana görseli atlatır. */

function img(id: string, sortOrder: number, extra: Partial<GalleryImageLike> = {}): GalleryImageLike {
  return { id, sortOrder, isPrimary: false, variantId: null, optionValueId: null, url: `/g/${id}`, ...extra };
}

// T46-003 benzeri: 01 siyah, 02 çöl, 03 genel.
const t003 = [img("01", 0, { isPrimary: true, optionValueId: "siyah" }), img("02", 1, { optionValueId: "col" }), img("03", 2)];

test("galeri seçimden bağımsız: her zaman bütün görseller, birincil önce", () => {
  assert.deepEqual(
    galleryImages([img("b", 2), img("a", 1), img("p", 5, { isPrimary: true })]).map((i) => i.id),
    ["p", "a", "b"],
  );
  assert.equal(galleryImages(t003).length, 3);
});

test("değer seçilince o değere bağlı ilk görsele atlar (T46-003: Siyah → 01, Çöl → 02)", () => {
  const gallery = galleryImages(t003);
  assert.equal(imageIdForSelection(gallery, { matchedVariantId: null, changedOptionValueId: "siyah" }), "01");
  assert.equal(imageIdForSelection(gallery, { matchedVariantId: null, changedOptionValueId: "col" }), "02");
});

test("görsel bağlı olmayan değer (Model) hiçbir şeyi değiştirmez", () => {
  const gallery = galleryImages(t003);
  assert.equal(imageIdForSelection(gallery, { matchedVariantId: "v-x", changedOptionValueId: "model-yazili" }), null);
});

test("eski variant_id bağı: tam varyant eşleşmesi önceliklidir, daraltma yok", () => {
  const images = [img("g", 0, { isPrimary: true }), img("v1", 1, { variantId: "var-1" }), img("c", 2, { optionValueId: "siyah" })];
  const gallery = galleryImages(images);
  assert.equal(imageIdForSelection(gallery, { matchedVariantId: "var-1", changedOptionValueId: "siyah" }), "v1");
  assert.equal(gallery.length, 3);
});

test("galeri asla boşalmaz: görseli olmayan renk seçilince de bütün görseller kalır", () => {
  const gallery = galleryImages(t003);
  const jump = imageIdForSelection(gallery, { matchedVariantId: null, changedOptionValueId: "ozel-desen-yok" });
  assert.equal(jump, null);
  assert.equal(activeGalleryImage(gallery, jump)?.id, "01");
  // Her olası seçim için galeri aynı ve dolu.
  for (const value of ["siyah", "col", "yok", null]) {
    const id = imageIdForSelection(gallery, { matchedVariantId: null, changedOptionValueId: value });
    assert.ok(activeGalleryImage(gallery, id));
    assert.equal(gallery.length, 3);
  }
});

test("galeri yalnız ürünün hiç (adresli) görseli yoksa boştur", () => {
  assert.deepEqual(galleryImages([]), []);
  assert.deepEqual(galleryImages([img("x", 0, { url: null })]), []);
  assert.equal(activeGalleryImage([], "x"), null);
});

test("alt metin: ürün adı, renge bağlıysa 'ürün adı – renk'", () => {
  const labels = new Map([["siyah", "Siyah"]]);
  assert.equal(galleryImageAlt("Canik MC9 Kılıf", t003[0], labels), "Canik MC9 Kılıf – Siyah");
  assert.equal(galleryImageAlt("Canik MC9 Kılıf", t003[2], labels), "Canik MC9 Kılıf");
});

test("kalıcı görsel adresi: uzantısız, okunur dosya adı", () => {
  assert.equal(slugifyImageLabel("Çöl Deseni"), "col-deseni");
  assert.equal(productImageFileName("canik-mc9-kilif", "Özel Desen"), "canik-mc9-kilif-ozel-desen");
  assert.equal(productImageFileName("", null), "gorsel");
  assert.equal(productImagePath("", "abc", "canik"), "/gorsel/urun/abc/canik");
  assert.equal(productImagePath("/store/t", "abc", "canik"), "/store/t/gorsel/urun/abc/canik");
});
