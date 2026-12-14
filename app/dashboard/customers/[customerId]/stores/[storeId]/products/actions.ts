"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireStoreEditorAccess, requireStoreAdminAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { productFormSchema } from "@/lib/validation/product";
import { storeProductsTag } from "@/lib/commerce/cache-tags";
import { followPlanSummary, planVariantsAfterProductPriceChange, samePrice } from "@/lib/commerce/variant-pricing";
import { logAuditEvent } from "@/lib/auth/audit-log";
import { toFriendlyError } from "@/lib/commerce/product-errors";
import { ensureBrandModelsExist } from "@/lib/commerce/brand-models";
import { getProductOrderCount } from "@/lib/commerce/product-order-history";
import { removeProductImageObject } from "@/lib/commerce/upload-product-image";
import type { ProductFormState } from "./form-state";
import { DRAFT_PRODUCT_NAME, findReusableDraft } from "@/lib/commerce/draft-products";
import { draftIdsCreatedBy, loadDraftCandidates, loadEmptyDrafts } from "@/lib/commerce/draft-products-server";

const INVALID_CATEGORY_MESSAGE = "Geçersiz kategori.";

/**
 * Faz 27 — çoklu kategori seçimi (category-picker.tsx). `categoryIds`
 * birden çok giriş, `primaryCategoryId` ana. Ana seçili değilse ilk seçili
 * ana kabul edilir; hiç seçim yoksa ikisi de boş.
 */
function readCategorySelection(formData: FormData): { ids: string[]; primaryId: string | null } {
  const ids = [...new Set(formData.getAll("categoryIds").map((value) => String(value).trim()).filter(Boolean))];
  const requestedPrimary = String(formData.get("primaryCategoryId") ?? "").trim();
  const primaryId = ids.includes(requestedPrimary) ? requestedPrimary : (ids[0] ?? null);
  return { ids, primaryId };
}

/** Tüm seçili kategoriler bu mağazaya ait mi? (Composite FK zaten son kapı; burada temiz hata mesajı için.) */
async function assertCategoriesBelongToStore(ids: string[], storeId: string): Promise<boolean> {
  if (ids.length === 0) return true;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("categories").select("id").eq("store_id", storeId).in("id", ids);
  return (data ?? []).length === ids.length;
}

/**
 * Faz 27 — ürünün kategori kümesini set_product_categories (migration 0043,
 * SECURITY INVOKER, tek transaction) ile yazar; products.category_id aynası
 * trigger'la gelir. Dönüş: eklenen/çıkarılan bağ sayıları (audit için).
 */
async function saveProductCategories(
  storeId: string,
  productId: string,
  selection: { ids: string[]; primaryId: string | null },
): Promise<{ error: string | null; added: number; removed: number }> {
  const supabase = await createSupabaseServerClient();
  const { data: before } = await supabase
    .from("product_categories")
    .select("category_id")
    .eq("store_id", storeId)
    .eq("product_id", productId);
  const beforeIds = new Set((before ?? []).map((row) => row.category_id));
  const { error } = await supabase.rpc("set_product_categories", {
    p_store_id: storeId,
    p_product_id: productId,
    p_category_ids: selection.ids,
    p_primary_category_id: selection.primaryId,
  });
  if (error) return { error: `Kategoriler kaydedilemedi: ${error.message}`, added: 0, removed: 0 };
  const added = selection.ids.filter((id) => !beforeIds.has(id)).length;
  const removed = [...beforeIds].filter((id) => !selection.ids.includes(id)).length;
  return { error: null, added, removed };
}
const INVALID_BRAND_MESSAGE = "Geçersiz marka.";

/**
 * FAZ 9 — `models` arrives as one FormData entry per tag (product-form.tsx
 * renders a hidden `<input name="models">` per selected model), so
 * `.getAll(...)` — not `.get(...)` — collects all of them. Trimmed,
 * emptied-filtered, and deduped here, before productFormSchema ever sees
 * the array — the schema itself only bounds element length/count (see its
 * own comment), it doesn't need to re-clean what this function already
 * cleaned.
 */
function readModelsField(formData: FormData): string[] {
  const raw = formData.getAll("models").map((value) => String(value).trim()).filter(Boolean);
  return [...new Set(raw)];
}

function readProductFormValues(formData: FormData) {
  return {
    name: formData.get("name"),
    slug: formData.get("slug"),
    sku: formData.get("sku"),
    barcode: formData.get("barcode"),
    models: readModelsField(formData),
    shortDescription: formData.get("shortDescription"),
    description: formData.get("description"),
    categoryId: formData.get("categoryId"),
    brandId: formData.get("brandId"),
    price: formData.get("price"),
    compareAtPrice: formData.get("compareAtPrice") || undefined,
    stock: formData.get("stock"),
    trackInventory: formData.get("trackInventory"),
    isActive: formData.get("isActive"),
    sortOrder: formData.get("sortOrder") ?? 0,
    seoTitle: formData.get("seoTitle"),
    seoDescription: formData.get("seoDescription"),
    // Ürün videosu (YouTube). Alan formda yoksa undefined: güncellemede mevcut değere dokunulmaz.
    videoUrl: formData.get("videoUrl") ?? undefined,
  };
}

/**
 * The DB composite FK (category_id, store_id) -> categories(id, store_id)
 * / (brand_id, store_id) -> brands(id, store_id) is the real, final
 * cross-tenant guard (migration 0017's P0 MIGRATION HARDENING FIX) — this
 * pre-SELECT is only here for a cleaner, field-specific error message
 * instead of a raw foreign-key-violation (23503) surfacing to the admin.
 */
async function assertBelongsToStore(table: "categories" | "brands", id: string, storeId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from(table).select("id").eq("id", id).eq("store_id", storeId).maybeSingle();
  return Boolean(data);
}

async function validateRelations(
  categoryId: string,
  brandId: string,
  storeId: string,
): Promise<string | null> {
  if (categoryId) {
    const validCategory = await assertBelongsToStore("categories", categoryId, storeId);
    if (!validCategory) return INVALID_CATEGORY_MESSAGE;
  }
  if (brandId) {
    const validBrand = await assertBelongsToStore("brands", brandId, storeId);
    if (!validBrand) return INVALID_BRAND_MESSAGE;
  }
  return null;
}

/** store_editor+ (RLS: products_insert_editor_tier). Redirects to the new product's detail page on success — same "create redirects to detail" shape as content/[type]/actions.ts's createContentItemAction. */
export async function createProductAction(
  customerId: string,
  storeId: string,
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const { user } = await requireStoreEditorAccess(storeId, customerId);

  const parsed = productFormSchema.safeParse(readProductFormValues(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Geçersiz form." };
  }

  const relationError = await validateRelations(parsed.data.categoryId ?? "", parsed.data.brandId ?? "", storeId);
  if (relationError) return { error: relationError };
  const categorySelection = readCategorySelection(formData);
  if (!(await assertCategoriesBelongToStore(categorySelection.ids, storeId))) return { error: INVALID_CATEGORY_MESSAGE };

  const supabase = await createSupabaseServerClient();
  const { data: product, error } = await supabase
    .from("products")
    .insert({
      // storeId comes ONLY from the route param (bound in
      // products/new/page.tsx via .bind(null, customerId, storeId)) — the
      // form never submits a store_id/storeId field.
      store_id: storeId,
      // Faz 27 — ana kategori; ek kategoriler aşağıda set_product_categories ile.
      category_id: categorySelection.primaryId,
      brand_id: parsed.data.brandId || null,
      name: parsed.data.name,
      slug: parsed.data.slug,
      sku: parsed.data.sku,
      barcode: parsed.data.barcode || null,
      models: parsed.data.models.length > 0 ? parsed.data.models : null,
      short_description: parsed.data.shortDescription || null,
      description: parsed.data.description || null,
      price: parsed.data.price,
      compare_at_price: parsed.data.compareAtPrice ?? null,
      stock: parsed.data.stock,
      track_inventory: parsed.data.trackInventory,
      is_active: parsed.data.isActive,
      sort_order: parsed.data.sortOrder,
      seo_title: parsed.data.seoTitle || null,
      seo_description: parsed.data.seoDescription || null,
      video_url: parsed.data.videoUrl || null,
    })
    .select("id")
    .single();

  if (error) {
    return { error: toFriendlyError(error) };
  }
  if (!product) {
    return { error: "Kaydedilemedi: bilinmeyen hata" };
  }

  if (categorySelection.ids.length > 1) {
    const categoryResult = await saveProductCategories(storeId, product.id, categorySelection);
    if (categoryResult.error) console.error("[products] create: extra categories failed:", categoryResult.error);
  }

  // Site Tasarımı v3 + Silahını Seç Sistemi devir metni, Kısım C —
  // "serbest giriş otomatik kataloğa eklenir" kuralı. Markasız bir ürün
  // (brandId boş) için model kataloğu anlamsız, atlanıyor. Ana ürün
  // kaydı bu adımdan ÖNCE zaten başarıyla tamamlandı — bu sadece bir
  // yan etki, best-effort (kendi doc comment'i).
  if (parsed.data.brandId && parsed.data.models.length > 0) {
    await ensureBrandModelsExist(storeId, parsed.data.brandId, parsed.data.models);
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "product.create",
    entityType: "product",
    entityId: product.id,
    metadata: { name: parsed.data.name, slug: parsed.data.slug, sku: parsed.data.sku },
  });

  revalidatePath(`/dashboard/customers/${customerId}/stores/${storeId}/products`);
  revalidateTag(storeProductsTag(storeId), "max");
  // Unified tabbed product screen: land the admin on the Görseller tab
  // right after creating a product, since that's typically the next
  // thing they add — see [productId]/page.tsx / product-tabs.tsx.
  redirect(`/dashboard/customers/${customerId}/stores/${storeId}/products/${product.id}?tab=images`);
}

/**
 * Faz 27 Kısım B — "Yeni ürün": hemen bir TASLAK ürün satırı oluşturur
 * (is_active=false) ve tek sayfa formuna yönlendirir; görsel, renk/varyant,
 * kategori doğrudan bu satıra eklenir (hepsi ürüne FK ile bağlı olduğu için
 * önce satır gerekir — Shopify da böyle yapar). Şema değişikliği yok:
 * "taslak" = is_active false. Slug/SKU benzersiz geçici değerler; admin
 * sayfada değiştirir. Yarıda bırakılan taslaklar ürün listesinde
 * "Yayında değil" filtresiyle görünür ve sipariş görmediyse silinebilir.
 * POST ile çağrılır (GET'te satır oluşturmak, link prefetch'lerinde
 * istenmeyen taslaklar üretebilirdi).
 */
export async function createDraftProductAction(customerId: string, storeId: string): Promise<void> {
  const { user } = await requireStoreEditorAccess(storeId, customerId);
  const supabase = await createSupabaseServerClient();

  // Faz 37 — aynı kullanıcının son 30 dakikada açtığı ve hiç dokunmadığı bir
  // taslak varsa yenisini açma, ona git (çift tıklama / geri-ileri ile
  // biriken boş taslaklar: 2026-11-23'te 3 saniyede 3 taslak).
  const candidates = await loadDraftCandidates(storeId);
  const own = await draftIdsCreatedBy(user.id, candidates.map((candidate) => candidate.id));
  const reusable = findReusableDraft(candidates, own);
  if (reusable) redirect(`/dashboard/customers/${customerId}/stores/${storeId}/products/${reusable.id}`);

  let productId: string | null = null;
  for (let attempt = 0; attempt < 3 && !productId; attempt++) {
    const suffix = randomBytes(3).toString("hex");
    const { data, error } = await supabase
      .from("products")
      .insert({
        store_id: storeId,
        name: DRAFT_PRODUCT_NAME,
        slug: `taslak-${suffix}`,
        sku: `TASLAK-${suffix.toUpperCase()}`,
        price: 0,
        stock: 0,
        track_inventory: true,
        is_active: false,
        sort_order: 0,
      })
      .select("id")
      .single();
    if (data) productId = data.id;
    else if (error && error.code !== "23505") {
      console.error("[products] draft create failed:", error.message);
      break;
    }
  }
  if (!productId) redirect(`/dashboard/customers/${customerId}/stores/${storeId}/products?draftError=1`);

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "product.create",
    entityType: "product",
    entityId: productId,
    metadata: { draft: true },
  });

  revalidatePath(`/dashboard/customers/${customerId}/stores/${storeId}/products`);
  redirect(`/dashboard/customers/${customerId}/stores/${storeId}/products/${productId}`);
}

/** store_editor+ (RLS: products_update_editor_tier). Also handles the is_active toggle when submitted through the full form (a separate lighter-weight toggleProductActiveAction exists for the detail page's standalone toggle button). */
export async function updateProductAction(
  customerId: string,
  storeId: string,
  productId: string,
  _prevState: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const { user } = await requireStoreEditorAccess(storeId, customerId);

  const parsed = productFormSchema.safeParse(readProductFormValues(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Geçersiz form." };
  }

  const relationError = await validateRelations(parsed.data.categoryId ?? "", parsed.data.brandId ?? "", storeId);
  if (relationError) return { error: relationError };
  const categorySelection = readCategorySelection(formData);
  if (!(await assertCategoriesBelongToStore(categorySelection.ids, storeId))) return { error: INVALID_CATEGORY_MESSAGE };

  const supabase = await createSupabaseServerClient();
  // Faz 34 — eski fiyat: değişirse, fiyatı eski ürün fiyatına eşit (kopyalanmış) varyantlar izlemeye alınır.
  const { data: before } = await supabase.from("products").select("price").eq("id", productId).eq("store_id", storeId).maybeSingle();
  const { error } = await supabase
    .from("products")
    .update({
      // Faz 27 — category_id BURADA yazılmıyor: kategori kümesi aşağıda
      // set_product_categories ile atomik yazılır, category_id aynası trigger'dan.
      brand_id: parsed.data.brandId || null,
      name: parsed.data.name,
      slug: parsed.data.slug,
      sku: parsed.data.sku,
      barcode: parsed.data.barcode || null,
      models: parsed.data.models.length > 0 ? parsed.data.models : null,
      short_description: parsed.data.shortDescription || null,
      description: parsed.data.description || null,
      price: parsed.data.price,
      compare_at_price: parsed.data.compareAtPrice ?? null,
      stock: parsed.data.stock,
      track_inventory: parsed.data.trackInventory,
      is_active: parsed.data.isActive,
      sort_order: parsed.data.sortOrder,
      seo_title: parsed.data.seoTitle || null,
      seo_description: parsed.data.seoDescription || null,
      ...(formData.has("videoUrl") ? { video_url: parsed.data.videoUrl || null } : {}),
      // Faz 30 — yalnız tek sayfa formu gönderdiğinde (personalizedField işareti).
      ...(formData.get("personalizedField") === "1"
        ? { is_personalized_non_returnable: formData.get("isPersonalizedNonReturnable") === "on" }
        : {}),
    })
    // Row-id filter is NEVER trusted alone — store_id is always ANDed in,
    // same discipline as every other update in this codebase.
    .eq("id", productId)
    .eq("store_id", storeId);

  if (error) {
    return { error: toFriendlyError(error) };
  }

  const categoryResult = await saveProductCategories(storeId, productId, categorySelection);
  if (categoryResult.error) return { error: categoryResult.error };
  if (categoryResult.added > 0 || categoryResult.removed > 0) {
    await logAuditEvent({
      userId: user.id,
      customerId,
      action: "product.categories_update",
      entityType: "product",
      entityId: productId,
      metadata: {
        source: "product_form",
        added: categoryResult.added,
        removed: categoryResult.removed,
        categoryIds: categorySelection.ids,
        primaryCategoryId: categorySelection.primaryId,
      },
    });
  }

  if (parsed.data.brandId && parsed.data.models.length > 0) {
    await ensureBrandModelsExist(storeId, parsed.data.brandId, parsed.data.models);
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "product.update",
    entityType: "product",
    entityId: productId,
    metadata: { name: parsed.data.name, slug: parsed.data.slug, isActive: parsed.data.isActive },
  });

  const notice = before ? await followProductPriceInVariants(supabase, { customerId, storeId, productId, userId: user.id, oldPrice: Number(before.price), newPrice: parsed.data.price }) : null;

  revalidatePath(`/dashboard/customers/${customerId}/stores/${storeId}/products`);
  revalidatePath(`/dashboard/customers/${customerId}/stores/${storeId}/products/${productId}`);
  revalidateTag(storeProductsTag(storeId), "max");
  return { error: null, notice };
}

/**
 * Faz 34 — ürün fiyatı değişince: fiyatı ESKİ ürün fiyatına eşit olan
 * varyantlar (oluşturulurken kopyalanmış, "izliyor" sayılanlar) NULL'a
 * çekilir → yeni ürün fiyatını izler; farklı fiyatlı varyantlar korunur.
 * Fiyat değişmediyse dokunulmaz. Denetim kaydı yazılır.
 */
async function followProductPriceInVariants(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  params: { customerId: string; storeId: string; productId: string; userId: string; oldPrice: number; newPrice: number },
): Promise<string | null> {
  if (samePrice(params.oldPrice, params.newPrice)) return null;
  const { data: rows } = await supabase
    .from("product_variants")
    .select("id, price, compare_at_price")
    .eq("product_id", params.productId)
    .eq("store_id", params.storeId);
  const variants = (rows ?? []).map((row) => ({
    id: row.id,
    price: row.price === null ? null : Number(row.price),
    compareAtPrice: row.compare_at_price === null ? null : Number(row.compare_at_price),
  }));
  if (variants.length === 0) return null;
  const plan = planVariantsAfterProductPriceChange(params.oldPrice, variants);
  if (plan.toFollow.length > 0) {
    const { error } = await supabase
      .from("product_variants")
      .update({ price: null, compare_at_price: null })
      .in("id", plan.toFollow)
      .eq("product_id", params.productId)
      .eq("store_id", params.storeId);
    if (error) {
      console.error("[products] variant follow update failed:", error.message);
      return "Ürün kaydedildi ancak seçenek fiyatları güncellenemedi; Renk ve seçenekler bölümünden kontrol edin.";
    }
    await logAuditEvent({
      userId: params.userId,
      customerId: params.customerId,
      action: "product.variant_prices_follow",
      entityType: "product",
      entityId: params.productId,
      metadata: { oldPrice: params.oldPrice, newPrice: params.newPrice, followed: plan.toFollow, kept: plan.kept },
    });
  }
  return followPlanSummary(plan, (value) => value.toLocaleString("tr-TR", { style: "currency", currency: "TRY" }));
}

/** Bound per-page via `.bind(null, customerId, storeId, productId, nextActive)` — store_editor+ (deactivating/reactivating is reversible, not the critical "kalıcı silme" tier). Same lighter-weight-toggle shape as navigation's toggleNavigationItemActiveAction. */
export async function toggleProductActiveAction(
  customerId: string,
  storeId: string,
  productId: string,
  nextActive: boolean,
): Promise<void> {
  const { user } = await requireStoreEditorAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("products")
    .update({ is_active: nextActive })
    .eq("id", productId)
    .eq("store_id", storeId);

  if (error) {
    console.error("[products] failed to toggle product active state:", error.message);
    return;
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "product.update",
    entityType: "product",
    entityId: productId,
    metadata: { isActive: nextActive },
  });

  revalidatePath(`/dashboard/customers/${customerId}/stores/${storeId}/products`);
  revalidatePath(`/dashboard/customers/${customerId}/stores/${storeId}/products/${productId}`);
  revalidateTag(storeProductsTag(storeId), "max");
}

/**
 * Permanent delete — store_admin+ ONLY (RLS: products_delete_admin_tier).
 * Unlike brand/category delete, this is NOT schema-safe-by-default: a
 * product's option_groups/product_variants/product_images (and, through
 * variants, variant_option_values) all reference it with
 * `on delete cascade` (migrations 0018/0019) — deleting a product takes
 * all of that with it. This is why delete-product-button.tsx requires an
 * explicit window.confirm() before submitting, the first confirm dialog
 * in this codebase (every other permanent delete here is a single "Sil"
 * click, safe because nothing else cascades from it).
 *
 * Admin Panel İşlevsellik devir metni, Kısım A — koşullu kalıcı silme.
 * `order_items.product_id -> products(id)` FK'si `ON DELETE SET NULL`
 * (information_schema ile doğrulandı) — yani DB bu silmeyi asla
 * ENGELLEMEZ, sadece sipariş satırlarının product_id'sini null'a çeker.
 * "Sipariş geçmişi olan ürün silinemez" bu yüzden bir DB kısıtı değil,
 * burada uygulanan bir İŞ KURALI: UI (delete-product-button.tsx) zaten
 * orderCount>0 ise butonu hiç submit edilemez yapıyor, ama bu action
 * client state'e güvenmeden AYNI kontrolü kendi tarafında TEKRAR yapıyor
 * (defense in depth — devtools'tan disabled kaldırılsa bile silme
 * gerçekleşmez).
 *
 * Gerçek Storage dosyaları (product_images.storage_path) ÖNCE silinir —
 * cascade sadece DB satırlarını temizler, Storage'daki gerçek dosyaları
 * DEĞİL; bu adım atlanırsa orphan dosya kalır (images/actions.ts'in
 * deleteProductImageAction'ındaki AYNI "Storage önce, DB sonra" sırası).
 */
export async function deleteProductAction(customerId: string, storeId: string, productId: string): Promise<void> {
  const { user } = await requireStoreAdminAccess(storeId, customerId);

  const orderCount = await getProductOrderCount(storeId, productId);
  if (orderCount > 0) {
    console.error(
      `[products] refused to permanently delete product ${productId}: ${orderCount} order_items row(s) reference it`,
    );
    return;
  }

  const supabase = await createSupabaseServerClient();

  const { data: images } = await supabase
    .from("product_images")
    .select("storage_path")
    .eq("product_id", productId)
    .eq("store_id", storeId);

  if (images && images.length > 0) {
    await Promise.all(images.map((image) => removeProductImageObject(image.storage_path)));
  }

  const { error } = await supabase.from("products").delete().eq("id", productId).eq("store_id", storeId);
  if (error) {
    console.error("[products] failed to delete product:", error.message);
    return;
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "product.delete",
    entityType: "product",
    entityId: productId,
    metadata: { imagesRemoved: images?.length ?? 0 },
  });

  revalidatePath(`/dashboard/customers/${customerId}/stores/${storeId}/products`);
  revalidateTag(storeProductsTag(storeId), "max");
  redirect(`/dashboard/customers/${customerId}/stores/${storeId}/products`);
}

/**
 * FAZ 2B-P1 (admin güçlendirme yol haritası) — Ürün kopyalama.
 * store_editor+ (create ile aynı tier — geri alınabilir, cascade riski
 * yok: kopya kendi bağımsız satırı).
 *
 * Sadece temel ürün alanlarını ve variant_id=null olan (yani ürün
 * geneline ait, belirli bir varyanta özel olmayan) görselleri kopyalar.
 * Varyantlar/ek ürün alanları (option_groups/option_values/
 * product_variants/product_addons) bu ilk sürümde BİLEREK kopyalanmıyor:
 * Taktikalp46'da şu an hiç varyant/addon yok, ve gerçek bir kopyalama
 * orada birden fazla junction tablosuna (variant_option_values dahil)
 * yazmayı gerektirir — çok daha yüksek riskli bir işlem. Gerçek katalog
 * verisiyle ihtiyaç görülürse P1.5 olarak eklenir (bkz.
 * ADMIN_URUN_YONETIMI_ANALIZ_VE_YOL_HARITASI.md).
 *
 * Kopyada bilinçli varsayılanlar (Shopify'ın "Duplicate"ı da aynı
 * mantıkla taslak/pasif bir kopya oluşturuyor):
 *   - slug/sku: ikisi de (store_id, col) üzerinde unique — "-kopya" /
 *     "-KOPYA" son ekiyle benzersizleştirilir; bu da çakışırsa (aynı ürün
 *     birden fazla kez kopyalanmışsa) kısa rastgele bir son ek eklenip
 *     BİR kez daha denenir.
 *   - barcode: NULL'a çekilir — fiziksel bir barkodun iki farklı ürün
 *     satırında görünmesi yanlış olur.
 *   - is_active: false, stock: 0 — admin fiyat/SKU/stoğu gözden geçirip
 *     kendi isteğiyle aktif etmeden müşteri tarafında görünmesin diye.
 */
export async function duplicateProductAction(customerId: string, storeId: string, productId: string): Promise<void> {
  const { user } = await requireStoreEditorAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: source, error: fetchError } = await supabase
    .from("products")
    .select(
      "name, slug, sku, models, short_description, description, category_id, brand_id, price, compare_at_price, track_inventory, sort_order, seo_title, seo_description, video_url",
    )
    .eq("id", productId)
    .eq("store_id", storeId)
    .maybeSingle();

  if (fetchError || !source) {
    console.error("[products] duplicate: source product not found:", fetchError?.message);
    return;
  }

  // Narrowed into its own const: `source`'s `!source` null-check above only
  // narrows its type in THIS function's body, not inside the nested
  // insertCopy() closure below (TS doesn't propagate closure-captured
  // narrowing) — `src` carries the already-narrowed, definitely-non-null
  // type into that closure instead.
  const src = source;
  const baseSlug = `${src.slug}-kopya`;
  const baseSku = `${src.sku}-KOPYA`;

  function insertCopy(slug: string, sku: string) {
    return supabase
      .from("products")
      .insert({
        store_id: storeId,
        category_id: src.category_id,
        brand_id: src.brand_id,
        name: `${src.name} (Kopya)`,
        slug,
        sku,
        barcode: null,
        models: src.models,
        short_description: src.short_description,
        description: src.description,
        price: src.price,
        compare_at_price: src.compare_at_price,
        stock: 0,
        track_inventory: src.track_inventory,
        is_active: false,
        sort_order: src.sort_order,
        seo_title: src.seo_title,
        seo_description: src.seo_description,
        video_url: src.video_url,
      })
      .select("id")
      .single();
  }

  let { data: copy, error: insertError } = await insertCopy(baseSlug, baseSku);

  // Aynı ürün birden fazla kez kopyalanmışsa "-kopya"/"-KOPYA" da
  // çakışabilir (23505 unique_violation) — kısa rastgele bir son ekle BİR
  // kez daha dene. İkinci deneme de başarısız olursa (çok düşük ihtimal)
  // aşağıdaki genel hata kontrolüne düşer ve sessizce durur.
  if (insertError?.code === "23505") {
    const suffix = Math.random().toString(36).slice(2, 6);
    ({ data: copy, error: insertError } = await insertCopy(`${baseSlug}-${suffix}`, `${baseSku}-${suffix}`));
  }

  if (insertError || !copy) {
    console.error("[products] duplicate: insert failed:", insertError?.message);
    return;
  }

  const { data: images } = await supabase
    .from("product_images")
    .select("storage_path, alt_text, sort_order, is_primary")
    .eq("product_id", productId)
    .eq("store_id", storeId)
    .is("variant_id", null);

  if (images && images.length > 0) {
    const { error: imagesError } = await supabase.from("product_images").insert(
      images.map((image) => ({
        store_id: storeId,
        product_id: copy!.id,
        storage_path: image.storage_path,
        alt_text: image.alt_text,
        sort_order: image.sort_order,
        is_primary: image.is_primary,
      })),
    );
    if (imagesError) {
      // Ürünün kendisi zaten oluşturuldu — görsel kopyalama başarısız olsa
      // bile admin devam edebilsin, sadece logla. Görselleri Görseller
      // sekmesinden manuel ekleyebilir.
      console.error("[products] duplicate: image copy failed:", imagesError.message);
    }
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "product.create",
    entityType: "product",
    entityId: copy.id,
    metadata: { duplicatedFrom: productId, slug: baseSlug, sku: baseSku },
  });

  revalidatePath(`/dashboard/customers/${customerId}/stores/${storeId}/products`);
  revalidateTag(storeProductsTag(storeId), "max");
  redirect(`/dashboard/customers/${customerId}/stores/${storeId}/products/${copy.id}`);
}

const BULK_PRODUCT_ACTIONS = new Set(["activate", "deactivate", "changeCategory", "deleteForever"]);

/**
 * FAZ 2B-P1 — Ürün listesinde çoklu seçim + toplu işlem.
 *
 * Admin Panel İşlevsellik devir metni, Kısım C — iki yeni işlem eklendi:
 * "changeCategory" (store_editor+, aktivasyon kadar geri alınabilir) ve
 * "deleteForever" (store_admin+, Kısım A'daki TEK satırlık
 * deleteProductAction ile AYNI iş kuralı: order_items'ı olan bir ürün
 * ASLA silinmez — burada client'ın hangi ürünleri seçtiğine değil,
 * sunucunun o anki gerçek order_items durumuna bakılıyor, sipariş
 * geçmişi olanlar sessizce atlanıp sadece olmayanlar silinir, sonuç
 * sayıları query param'larla ?bulkDeleted=N&bulkSkipped=M olarak
 * sayfaya geri taşınıyor (page.tsx bunu bir banner olarak gösteriyor).
 *
 * Her işlem KENDİ minimum tier kontrolünü BAĞIMSIZ çağırıyor (hepsi için
 * tek bir ortak requireStoreEditorAccess çağrısının üstüne "deleteForever
 * ekstra admin ister" eklemek yerine) — bu codebase'in zaten her action'da
 * tekrarladığı "her action kendi erişim kapısını kendi başına çağırır"
 * disiplini.
 *
 * Bound edilmiyor — products/page.tsx'te doğrudan
 * `<form action={bulkUpdateProductsAction.bind(null, customerId, storeId)}>`
 * olarak kullanılıyor; seçili productId'ler ve seçilen işlem FormData
 * üzerinden (checkbox'lar + bir <select>) geliyor.
 */
export async function bulkUpdateProductsAction(customerId: string, storeId: string, formData: FormData): Promise<void> {
  const productIds = formData.getAll("productIds").map(String).filter(Boolean);
  const bulkAction = String(formData.get("bulkAction") ?? "");
  const basePath = `/dashboard/customers/${customerId}/stores/${storeId}/products`;

  if (productIds.length === 0 || !BULK_PRODUCT_ACTIONS.has(bulkAction)) {
    return;
  }

  if (bulkAction === "deleteForever") {
    const { user } = await requireStoreAdminAccess(storeId, customerId);
    const supabase = await createSupabaseServerClient();

    const { data: orderedRows } = await supabase
      .from("order_items")
      .select("product_id")
      .eq("store_id", storeId)
      .in("product_id", productIds);
    const orderedProductIds = new Set((orderedRows ?? []).map((row) => row.product_id).filter((id): id is string => Boolean(id)));

    const deletableIds = productIds.filter((id) => !orderedProductIds.has(id));
    const skippedCount = productIds.length - deletableIds.length;
    let deletedCount = 0;

    if (deletableIds.length > 0) {
      const { data: images } = await supabase
        .from("product_images")
        .select("storage_path")
        .eq("store_id", storeId)
        .in("product_id", deletableIds);
      if (images && images.length > 0) {
        await Promise.all(images.map((image) => removeProductImageObject(image.storage_path)));
      }

      const { data: deleted, error } = await supabase
        .from("products")
        .delete()
        .in("id", deletableIds)
        .eq("store_id", storeId)
        .select("id");

      if (error) {
        console.error("[products] bulk permanent delete failed:", error.message);
      } else {
        deletedCount = deleted?.length ?? 0;
        await logAuditEvent({
          userId: user.id,
          customerId,
          action: "product.delete",
          entityType: "product",
          entityId: null,
          metadata: { bulk: true, deletedIds: deleted?.map((row) => row.id) ?? [], skippedCount },
        });
      }
    }

    revalidatePath(basePath);
    revalidateTag(storeProductsTag(storeId), "max");
    redirect(`${basePath}?bulkDeleted=${deletedCount}&bulkSkipped=${skippedCount}`);
  }

  if (bulkAction === "changeCategory") {
    const { user } = await requireStoreEditorAccess(storeId, customerId);
    const categoryId = String(formData.get("bulkCategoryId") ?? "").trim();
    if (!categoryId) return;

    const validCategory = await assertBelongsToStore("categories", categoryId, storeId);
    if (!validCategory) return;

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("products")
      .update({ category_id: categoryId })
      .in("id", productIds)
      .eq("store_id", storeId);

    if (error) {
      console.error("[products] bulk category change failed:", error.message);
      return;
    }

    await logAuditEvent({
      userId: user.id,
      customerId,
      action: "product.update",
      entityType: "product",
      entityId: null,
      metadata: { bulk: true, bulkAction, productIds, categoryId },
    });

    revalidatePath(basePath);
    revalidateTag(storeProductsTag(storeId), "max");
    return;
  }

  // activate / deactivate — eski davranış, değişmedi.
  const { user } = await requireStoreEditorAccess(storeId, customerId);
  const nextActive = bulkAction === "activate";

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("products")
    .update({ is_active: nextActive })
    // Row-id filtresi TEK BAŞINA asla güvenilmez — store_id her zaman
    // AND'lenir, bu dosyadaki her update ile aynı disiplin. `.in()` ile
    // birden fazla id, ama hepsi aynı store_id şartına tabi — başka bir
    // mağazanın ürün id'si buraya sızsa bile hiçbir satırı etkilemez.
    .in("id", productIds)
    .eq("store_id", storeId);

  if (error) {
    console.error("[products] bulk update failed:", error.message);
    return;
  }

  await logAuditEvent({
    userId: user.id,
    customerId,
    action: "product.update",
    entityType: "product",
    entityId: null,
    metadata: { bulk: true, bulkAction, productIds, isActive: nextActive },
  });

  revalidatePath(basePath);
  revalidateTag(storeProductsTag(storeId), "max");
}

/**
 * Faz 37 — "Boş taslakları temizle" (store_admin+, kalıcı silme katmanı).
 * Yalnız HİÇ düzenlenmemiş, görselsiz, varyantsız/seçeneksiz, eksiz,
 * kategorisiz ve hiç sipariş edilmemiş taslaklar (isUntouchedDraft +
 * bağlı kayıt sayısı 0). Her satır silinmeden önce sipariş sayısı yeniden
 * kontrol edilir; store_id her sorguda.
 */
export async function cleanupEmptyDraftsAction(customerId: string, storeId: string): Promise<void> {
  const { user } = await requireStoreAdminAccess(storeId, customerId);
  const base = `/dashboard/customers/${customerId}/stores/${storeId}/products`;
  const drafts = await loadEmptyDrafts(storeId);
  const supabase = await createSupabaseServerClient();
  const deleted: string[] = [];
  for (const draft of drafts) {
    if ((await getProductOrderCount(storeId, draft.id)) > 0) continue;
    const { error } = await supabase.from("products").delete().eq("id", draft.id).eq("store_id", storeId).eq("is_active", false);
    if (error) console.error("[products] empty draft delete failed:", error.message);
    else deleted.push(draft.id);
  }
  if (deleted.length > 0) {
    await logAuditEvent({
      userId: user.id,
      customerId,
      action: "product.empty_drafts_cleanup",
      entityType: "store",
      entityId: storeId,
      metadata: { deletedProductIds: deleted, slugs: drafts.filter((draft) => deleted.includes(draft.id)).map((draft) => draft.slug) },
    });
  }
  revalidatePath(base);
  redirect(`${base}?taslakTemizlendi=${deleted.length}`);
}
