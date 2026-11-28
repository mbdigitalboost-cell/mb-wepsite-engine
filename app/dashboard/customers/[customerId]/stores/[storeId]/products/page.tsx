import { notFound } from "next/navigation";
import Link from "next/link";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LOW_STOCK_THRESHOLD } from "@/lib/commerce/inventory";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/commerce/product-image-constants";
import { formatPrice } from "@/lib/utils/format-price";
import { bulkUpdateProductsAction, duplicateProductAction, createDraftProductAction, cleanupEmptyDraftsAction } from "./actions";
import { NewProductButton } from "./new-product-button";
import { ConfirmSubmitButton } from "../returns/confirm-submit-button";
import { loadEmptyDrafts } from "@/lib/commerce/draft-products-server";
import { DuplicateProductButton } from "./duplicate-product-button";
import { ProductSearchInput } from "./product-search-input";
import { BulkActionControls } from "./bulk-action-controls";
import { toIlikePattern, toSafeOrValue } from "@/lib/utils/postgrest-search";
import { PRODUCT_ISSUE_LABELS, productIssues, summarizeIssues, type ProductIssue } from "@/components/dashboard/products/product-checks";
import { PRODUCTS_TABS, activeProductsTab, productsPageHref, productsTabHref } from "@/components/dashboard/products/products-filters";
import { AdminPageHeader } from "@/components/dashboard/ui/admin-page-header";
import { AdminCard } from "@/components/dashboard/ui/admin-card";
import { AdminTabs } from "@/components/dashboard/ui/admin-tabs";
import { NoticeBox } from "@/components/dashboard/ui/notice-box";
import { StatusPill } from "@/components/dashboard/ui/status-pill";
import { adminButtonClasses, adminFieldClasses } from "@/components/dashboard/ui/button-classes";

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  models: string[] | null;
  brand_id: string | null;
  category_id: string | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  track_inventory: boolean;
  is_active: boolean;
}

interface ProductsSearchParams {
  [key: string]: string | undefined;
  q?: string;
  categoryId?: string;
  brandId?: string;
  active?: string;
  stock?: string;
  /** Faz 3 — "Eksik bilgili" sekmesi. */
  issues?: string;
  sort?: string;
  page?: string;
  /** Yalnızca bulkUpdateProductsAction'ın "deleteForever" redirect'inden gelir — hiçbir bağlantıya taşınmaz, tek seferlik bir banner. */
  bulkDeleted?: string;
  bulkSkipped?: string;
  /** Faz 37 — cleanupEmptyDraftsAction sonucu (tek seferlik bilgi). */
  taslakTemizlendi?: string;
}

const PAGE_SIZE = 20;
const NO_MATCH_ID = "00000000-0000-0000-0000-000000000000";

/** İsim/fiyat/stok/oluşturulma tarihi, artan/azalan. */
const SORT_OPTIONS: Record<string, { column: "name" | "price" | "stock" | "created_at"; ascending: boolean }> = {
  name_asc: { column: "name", ascending: true },
  name_desc: { column: "name", ascending: false },
  price_asc: { column: "price", ascending: true },
  price_desc: { column: "price", ascending: false },
  stock_asc: { column: "stock", ascending: true },
  stock_desc: { column: "stock", ascending: false },
  created_at_desc: { column: "created_at", ascending: false },
  created_at_asc: { column: "created_at", ascending: true },
};

// Arama kaçışı (toIlikePattern / toSafeOrValue) ortak dosyada: lib/utils/postgrest-search.ts.

/**
 * Ürünler listesi — Admin Yenileme Faz 3 (tasarım "A3"): başlık, eksik bilgi
 * uyarısı, durum sekmeleri, filtre satırı, toplu işlem çubuğu ve tablo
 * (küçük görsel, varyant özeti, sorun etiketleri). Sunucu işlemleri
 * (actions.ts) ve imzaları DEĞİŞMEDİ. Arama + kategori/marka filtresi +
 * offset/limit sayfalama tamamen GET sorgu parametreleriyle (az JS).
 *
 * "Eksik bilgili" hesabı: barkodun kontrol hanesi SQL'de hesaplanamadığı için
 * mağazanın bütün ürünleri (yalnız birkaç kolon) ve görsel bağları okunur,
 * kural JS'te uygulanır (product-checks.ts). Bu iki hafif sorgu hem üstteki
 * uyarıyı hem "Eksik bilgili" sekmesini besler. NOT: ürün ya da görsel sayısı
 * 1.000'i aşarsa (PostgREST'in varsayılan satır sınırı) bu yaklaşım yeniden
 * değerlendirilmelidir (ör. veritabanında bir görünüm).
 */
export default async function StoreProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ customerId: string; storeId: string }>;
  searchParams: Promise<ProductsSearchParams>;
}) {
  const { customerId, storeId } = await params;
  const sp = await searchParams;
  const { isAdmin } = await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const { data: store } = await supabase
    .from("stores")
    .select("id, name")
    .eq("id", storeId)
    .eq("customer_id", customerId)
    .maybeSingle();
  if (!store) notFound();
  // Faz 29 — toplu işlem onay metninde müşteri adı (yanlış müşteride işlem yapılmasın).
  const { data: scopeCustomer } = await supabase.from("customers").select("name").eq("id", customerId).maybeSingle();
  const scopeLabel = `${scopeCustomer?.name ?? "?"} · ${store.name}`;
  // Faz 37 — hiç düzenlenmemiş, hiçbir şey bağlanmamış taslaklar (temizle düğmesi yalnız admin'e).
  const emptyDrafts = isAdmin ? await loadEmptyDrafts(storeId) : [];

  const [{ data: categories }, { data: brands }, { data: checkRows }, { data: imageLinks }, { count: lowCount }, { count: outCount }] = await Promise.all([
    supabase.from("categories").select("id, name").eq("store_id", storeId).order("name", { ascending: true }),
    supabase.from("brands").select("id, name").eq("store_id", storeId).order("name", { ascending: true }),
    // Eksik bilgi hesabı için: mağazanın bütün ürünleri (hafif kolonlar) + görsel bağları.
    supabase.from("products").select("id, description, short_description, barcode, price").eq("store_id", storeId),
    supabase.from("product_images").select("product_id").eq("store_id", storeId),
    // Sekme sayaçları: aşağıdaki stok filtresiyle AYNI kurallar (mağaza geneli).
    supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("track_inventory", true).gt("stock", 0).lte("stock", LOW_STOCK_THRESHOLD),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("track_inventory", true).eq("stock", 0),
  ]);

  const imageCountByProduct = new Map<string, number>();
  for (const link of imageLinks ?? []) imageCountByProduct.set(link.product_id, (imageCountByProduct.get(link.product_id) ?? 0) + 1);
  const issuesByProduct = new Map<string, ProductIssue[]>();
  for (const row of checkRows ?? []) {
    const issues = productIssues({
      imageCount: imageCountByProduct.get(row.id) ?? 0,
      description: row.description,
      shortDescription: row.short_description,
      barcode: row.barcode,
      price: Number(row.price),
    });
    if (issues.length > 0) issuesByProduct.set(row.id, issues);
  }
  const incompleteIds = [...issuesByProduct.keys()];

  const activeTab = activeProductsTab(sp);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const basePath = `/dashboard/customers/${customerId}/stores/${storeId}/products`;

  let query = supabase
    .from("products")
    .select("id, name, slug, sku, models, brand_id, category_id, price, compare_at_price, stock, track_inventory, is_active", { count: "exact" })
    .eq("store_id", storeId);

  const q = sp.q?.trim();
  if (q) {
    const pattern = toSafeOrValue(toIlikePattern(q));
    query = query.or(`name.ilike.${pattern},sku.ilike.${pattern}`);
  }
  // Faz 27 — kategori filtresi çoklu kategori bağlarından (ana + ek kategoriler).
  if (sp.categoryId) {
    const { data: links } = await supabase.from("product_categories").select("product_id").eq("store_id", storeId).eq("category_id", sp.categoryId);
    const ids = [...new Set((links ?? []).map((row) => row.product_id))];
    query = query.in("id", ids.length > 0 ? ids : [NO_MATCH_ID]);
  }
  if (sp.brandId) query = query.eq("brand_id", sp.brandId);
  if (sp.active === "true") query = query.eq("is_active", true);
  if (sp.active === "false") query = query.eq("is_active", false);

  // Stok filtresi — Dashboard'un "düşük stok" sayısıyla AYNI eşik
  // (LOW_STOCK_THRESHOLD). "Stokta" = sınırsız takip (track_inventory=false)
  // VEYA eşiğin üzerinde stok.
  if (sp.stock === "out") {
    query = query.eq("track_inventory", true).eq("stock", 0);
  } else if (sp.stock === "low") {
    query = query.eq("track_inventory", true).gt("stock", 0).lte("stock", LOW_STOCK_THRESHOLD);
  } else if (sp.stock === "in") {
    query = query.or(`track_inventory.eq.false,stock.gt.${LOW_STOCK_THRESHOLD}`);
  }

  const sortOption = sp.sort ? SORT_OPTIONS[sp.sort] : undefined;
  if (sortOption) {
    query = query.order(sortOption.column, { ascending: sortOption.ascending });
  } else {
    // Varsayılan — admin'in kendi elle sıraladığı sort_order.
    query = query.order("sort_order", { ascending: true });
  }

  // "Eksik bilgili" sekmesi: eksik ürün yoksa sorgu HİÇ atılmaz (boş `in ()` hata verir).
  const incompleteTabEmpty = sp.issues === "1" && incompleteIds.length === 0;
  if (sp.issues === "1" && !incompleteTabEmpty) query = query.in("id", incompleteIds);

  const { data: products, count } = incompleteTabEmpty ? { data: [] as ProductRow[], count: 0 } : await query.range(offset, offset + PAGE_SIZE - 1);

  const rows = (products ?? []) as ProductRow[];
  const rowIds = rows.map((row) => row.id);
  const brandNameById = new Map((brands ?? []).map((brand) => [brand.id, brand.name]));
  const categoryNameById = new Map((categories ?? []).map((category) => [category.id, category.name]));
  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  // Listelenen ürünlerin varyantları ve görselleri: sayfa başına birer sorgu.
  const [{ data: variantRows }, { data: imageRows }] =
    rowIds.length > 0
      ? await Promise.all([
          supabase
            .from("product_variants")
            .select("product_id, name, stock, is_active, sort_order")
            .eq("store_id", storeId)
            .in("product_id", rowIds)
            .order("sort_order", { ascending: true }),
          supabase
            .from("product_images")
            .select("product_id, storage_path, is_primary, sort_order")
            .eq("store_id", storeId)
            .in("product_id", rowIds)
            .order("sort_order", { ascending: true }),
        ])
      : [{ data: [] }, { data: [] }];

  const variantsByProduct = new Map<string, { name: string; stock: number }[]>();
  for (const variant of variantRows ?? []) {
    if (!variant.is_active) continue;
    variantsByProduct.set(variant.product_id, [...(variantsByProduct.get(variant.product_id) ?? []), { name: variant.name, stock: variant.stock }]);
  }

  // Küçük görsel: birincil görsel, yoksa en küçük sıra numaralı. `product-images`
  // ÖZEL bucket olduğu için adresler imzalanır — TEK toplu çağrıyla. İmza
  // alınamazsa satır görselsiz (gri kutu) çizilir, sayfa çökmez.
  const thumbPathByProduct = new Map<string, string>();
  for (const image of imageRows ?? []) {
    if (image.is_primary || !thumbPathByProduct.has(image.product_id)) thumbPathByProduct.set(image.product_id, image.storage_path);
  }
  const thumbUrlByPath = new Map<string, string>();
  const thumbPaths = [...new Set(thumbPathByProduct.values())];
  if (thumbPaths.length > 0) {
    try {
      const { data: signed, error: signError } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).createSignedUrls(thumbPaths, 3600);
      if (signError) console.error("[products] küçük görseller imzalanamadı:", signError.message);
      for (const entry of signed ?? []) {
        if (entry.path && entry.signedUrl && !entry.error) thumbUrlByPath.set(entry.path, entry.signedUrl);
      }
    } catch (error) {
      console.error("[products] küçük görseller imzalanamadı:", error instanceof Error ? error.message : "unknown");
    }
  }

  const hasFilters = Boolean(q || sp.categoryId || sp.brandId || sp.sort || sp.stock === "in");
  const clearHref = productsTabHref(basePath, {}, activeTab);
  const incompleteSummary = summarizeIssues([...issuesByProduct.values()]);
  const tabCounts: Record<string, number | undefined> = { low: lowCount ?? 0, out: outCount ?? 0, incomplete: incompleteIds.length };

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Ürünler"
        actions={
          <>
            <Link href={`${basePath}/import`} className={adminButtonClasses("secondary")}>
              Excel ile yükle
            </Link>
            {/* Faz 27 — taslak satır POST ile oluşturulur, tek sayfa formuna gider. */}
            <form action={createDraftProductAction.bind(null, customerId, storeId)}>
              <NewProductButton label="+ Ürün ekle" />
            </form>
          </>
        }
      />

      {sp.taslakTemizlendi !== undefined ? (
        <NoticeBox tone="success">
          {scopeLabel}: {sp.taslakTemizlendi} boş taslak silindi.
        </NoticeBox>
      ) : null}

      {emptyDrafts.length > 0 ? (
        <NoticeBox tone="info">
          <form action={cleanupEmptyDraftsAction.bind(null, customerId, storeId)} className="flex flex-wrap items-center gap-3">
            <span>
              {emptyDrafts.length} boş taslak var (hiç düzenlenmemiş, görselsiz, siparişsiz: {emptyDrafts.map((draft) => draft.slug).join(", ")}).
            </span>
            <ConfirmSubmitButton
              variant="outline"
              label="Boş taslakları temizle"
              confirmText={`${scopeLabel}\n\n${emptyDrafts.length} boş taslak kalıcı olarak silinsin mi? (Yalnız hiç düzenlenmemiş, görselsiz ve siparişsiz "Yeni ürün" taslakları.)`}
            />
          </form>
        </NoticeBox>
      ) : null}

      {/* bulkUpdateProductsAction'ın "deleteForever" dalından gelen tek seferlik sonuç banner'ı. */}
      {sp.bulkDeleted !== undefined || sp.bulkSkipped !== undefined ? (
        <NoticeBox tone="warning">
          {sp.bulkDeleted} ürün kalıcı olarak silindi
          {Number(sp.bulkSkipped ?? 0) > 0 ? `, ${sp.bulkSkipped} ürün sipariş geçmişi olduğu için atlandı (sipariş geçmişi korunuyor).` : "."}
        </NoticeBox>
      ) : null}

      {incompleteIds.length > 0 && activeTab !== "incomplete" ? (
        <NoticeBox tone="warning">
          <span className="font-medium">{incompleteIds.length} üründe eksik bilgi var</span>
          {incompleteSummary ? <span> ({incompleteSummary})</span> : null}.{" "}
          <Link href={productsTabHref(basePath, sp, "incomplete")} className="font-medium underline underline-offset-2">
            Göster →
          </Link>
        </NoticeBox>
      ) : null}

      <AdminTabs
        label="Ürün durumları"
        activeKey={activeTab}
        tabs={PRODUCTS_TABS.map((tab) => ({ key: tab.key, label: tab.label, href: productsTabHref(basePath, sp, tab.key), count: tab.counted ? tabCounts[tab.key] : undefined }))}
      />

      <AdminCard>
        {/* GET formu: sekmenin parametreleri (active/stock/issues) gizli alanla korunur. */}
        <form method="get" action={basePath} className="flex flex-wrap items-end gap-3">
          {sp.active ? <input type="hidden" name="active" value={sp.active} /> : null}
          {sp.stock ? <input type="hidden" name="stock" value={sp.stock} /> : null}
          {sp.issues === "1" ? <input type="hidden" name="issues" value="1" /> : null}
          <div className="min-w-[200px] flex-1">
            <label htmlFor="q" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
              Ara (isim / SKU)
            </label>
            <ProductSearchInput basePath={basePath} initialValue={sp.q ?? ""} />
          </div>
          <div>
            <label htmlFor="categoryId" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
              Kategori
            </label>
            <select id="categoryId" name="categoryId" defaultValue={sp.categoryId ?? ""} className={adminFieldClasses}>
              <option value="">Tümü</option>
              {(categories ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="brandId" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
              Marka
            </label>
            <select id="brandId" name="brandId" defaultValue={sp.brandId ?? ""} className={adminFieldClasses}>
              <option value="">Tümü</option>
              {(brands ?? []).map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sort" className="mb-1.5 block text-xs font-medium text-[var(--admin-muted)]">
              Sırala
            </label>
            <select id="sort" name="sort" defaultValue={sp.sort ?? ""} className={adminFieldClasses}>
              <option value="">Varsayılan (manuel sıra)</option>
              <option value="name_asc">İsim (A-Z)</option>
              <option value="name_desc">İsim (Z-A)</option>
              <option value="price_asc">Fiyat (Düşük-Yüksek)</option>
              <option value="price_desc">Fiyat (Yüksek-Düşük)</option>
              <option value="stock_asc">Stok (Düşük-Yüksek)</option>
              <option value="stock_desc">Stok (Yüksek-Düşük)</option>
              <option value="created_at_desc">Eklenme Tarihi (Yeni-Eski)</option>
              <option value="created_at_asc">Eklenme Tarihi (Eski-Yeni)</option>
            </select>
          </div>
          <button type="submit" className={adminButtonClasses("secondary")}>
            Filtrele
          </button>
          {hasFilters ? (
            <Link href={clearHref} className="admin-focus inline-flex min-h-10 items-center rounded text-sm text-[var(--admin-muted)] underline-offset-2 hover:underline">
              Temizle
            </Link>
          ) : null}
        </form>
      </AdminCard>

      {rows.length === 0 ? (
        <AdminCard>
          <p className="text-sm text-[var(--admin-muted)]">
            {activeTab === "incomplete" && !hasFilters ? "Eksik bilgili ürün yok." : hasFilters || activeTab !== "all" ? "Bu filtreyle ürün bulunamadı." : "Henüz ürün yok."}
          </p>
          {hasFilters || activeTab !== "all" ? (
            <Link href={basePath} className="admin-focus mt-2 inline-flex min-h-10 items-center rounded text-sm text-[var(--admin-text)] underline underline-offset-2">
              Filtreleri temizle
            </Link>
          ) : null}
        </AdminCard>
      ) : (
        /**
         * Toplu seçim/işlem formu. Filtre formundan (yukarıda, method="get")
         * tamamen AYRI bir <form> — biri GET, diğeri POST/server action; iç
         * içe olamazlar. Satırdaki "Kopyala" aynı formun içinde kendi
         * formAction'ıyla çalışır.
         */
        <form action={bulkUpdateProductsAction.bind(null, customerId, storeId)}>
          <AdminCard padded={false}>
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--admin-border)] px-4 py-3 text-sm text-[var(--admin-muted)]">
              <BulkActionControls categories={categories ?? []} scopeLabel={scopeLabel} />
              <span className="text-xs">Kalıcı sil: sipariş geçmişi olanlar otomatik atlanır.</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead className="text-xs text-[var(--admin-muted)]">
                  <tr className="border-b border-[var(--admin-border)]">
                    <th scope="col" className="w-10 py-2.5 pr-1 pl-4 font-medium">
                      <span className="sr-only">Seç</span>
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Ürün
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Durum
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Stok
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Kategori
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">
                      Marka
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">
                      Fiyat
                    </th>
                    <th scope="col" className="py-2.5 pr-4 pl-3 font-medium">
                      <span className="sr-only">İşlemler</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((product) => {
                    const variants = variantsByProduct.get(product.id) ?? [];
                    const thumbPath = thumbPathByProduct.get(product.id);
                    const thumbUrl = thumbPath ? thumbUrlByPath.get(thumbPath) : undefined;
                    const issues = issuesByProduct.get(product.id) ?? [];
                    const variantStockTotal = variants.reduce((sum, variant) => sum + variant.stock, 0);
                    return (
                      <tr key={product.id} className="border-b border-[var(--admin-border-soft)] align-top last:border-b-0 hover:bg-[#fafafa]">
                        <td className="py-3 pr-1 pl-4">
                          <input type="checkbox" name="productIds" value={product.id} aria-label={`${product.name} seç`} className="mt-3 h-4 w-4 rounded border-[var(--admin-border)]" />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-start gap-3">
                            {thumbUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- imzalı, kısa ömürlü adres; next/image önbelleğine girmemeli.
                              <img src={thumbUrl} alt="" width={40} height={40} loading="lazy" className="h-10 w-10 shrink-0 rounded-md border border-[var(--admin-border)] bg-[#f3f4f6] object-cover" />
                            ) : (
                              <span aria-hidden="true" className="h-10 w-10 shrink-0 rounded-md border border-[var(--admin-border)] bg-[#f3f4f6]" />
                            )}
                            <div className="min-w-0">
                              <Link href={`${basePath}/${product.id}`} className="admin-focus rounded font-medium text-[var(--admin-text)] underline-offset-2 hover:underline">
                                {product.name}
                              </Link>
                              <p className="mt-0.5 text-xs text-[var(--admin-muted)]">
                                {variants.length > 0
                                  ? `${variants.length} varyant · ${variants
                                      .slice(0, 3)
                                      .map((variant) => variant.name)
                                      .join(", ")}${variants.length > 3 ? "…" : ""}`
                                  : product.sku
                                    ? `SKU: ${product.sku}`
                                    : `/${product.slug}`}
                                {product.models && product.models.length > 0 ? ` · Model: ${product.models.join(", ")}` : ""}
                              </p>
                              {issues.length > 0 ? (
                                <p className="mt-1 flex flex-wrap gap-1">
                                  {issues.map((issue) => (
                                    <StatusPill key={issue} variant="warning">
                                      {PRODUCT_ISSUE_LABELS[issue]}
                                    </StatusPill>
                                  ))}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {product.is_active ? <StatusPill variant="success">Yayında</StatusPill> : <StatusPill variant="neutral">Taslak / pasif</StatusPill>}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {!product.track_inventory ? (
                            <span className="text-[var(--admin-muted)]" title="Stok takibi kapalı">
                              —
                            </span>
                          ) : variants.length > 0 ? (
                            <>
                              <span className="block text-[var(--admin-text)]">{variantStockTotal}</span>
                              <span className="block text-xs text-[var(--admin-muted)]">({variants.map((variant) => variant.stock).join(" + ")})</span>
                            </>
                          ) : (
                            <span className="text-[var(--admin-text)]">{product.stock}</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-[var(--admin-muted)]">{(product.category_id && categoryNameById.get(product.category_id)) || "—"}</td>
                        <td className="px-3 py-3 text-[var(--admin-muted)]">{(product.brand_id && brandNameById.get(product.brand_id)) || "—"}</td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <span className="block font-medium text-[var(--admin-text)]">{formatPrice(Number(product.price))}</span>
                          {product.compare_at_price !== null && Number(product.compare_at_price) > Number(product.price) ? (
                            <span className="block text-xs text-[var(--admin-muted)] line-through">{formatPrice(Number(product.compare_at_price))}</span>
                          ) : null}
                        </td>
                        <td className="py-3 pr-4 pl-3 text-right">
                          <DuplicateProductButton action={duplicateProductAction.bind(null, customerId, storeId, product.id)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </AdminCard>
        </form>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm text-[var(--admin-muted)]">
          <span>
            Sayfa {page} / {totalPages} ({totalCount} ürün)
          </span>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Link href={productsPageHref(basePath, sp, page - 1)} className={adminButtonClasses("secondary")}>
                ← Önceki
              </Link>
            ) : (
              <span className={`${adminButtonClasses("secondary")} pointer-events-none opacity-40`}>← Önceki</span>
            )}
            {page < totalPages ? (
              <Link href={productsPageHref(basePath, sp, page + 1)} className={adminButtonClasses("secondary")}>
                Sonraki →
              </Link>
            ) : (
              <span className={`${adminButtonClasses("secondary")} pointer-events-none opacity-40`}>Sonraki →</span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
