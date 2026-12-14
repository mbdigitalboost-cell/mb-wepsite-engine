"use client";

import { createContext, useActionState, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { initialProductFormState, type ProductFormState } from "./form-state";
import { CategoryPicker, type CategoryPickerOption } from "./category-picker";
import { submitWithoutReset } from "@/lib/utils/submit-without-reset";
import { gtinStatus } from "@/components/dashboard/products/product-checks";
import { StatusPill } from "@/components/dashboard/ui/status-pill";
import { adminButtonClasses } from "@/components/dashboard/ui/button-classes";
import { NoticeBox } from "@/components/dashboard/ui/notice-box";
import { INVALID_YOUTUBE_URL_MESSAGE, parseYouTubeUrl, youtubeThumbnailUrl } from "@/lib/commerce/youtube";

/**
 * Faz 27 Kısım B — tek sayfa ürün formu (Shopify düzeni).
 *
 * Neden bağlam + `form` niteliği: ürünün temel alanları TEK bir form
 * (updateProductAction) ama sayfada aralarına kendi formları olan bölümler
 * giriyor (Görseller, Renk ve seçenekler, Ek ürün alanları — images-tab /
 * variants-tab / addons-tab, değişmeden). HTML iç içe forma izin vermez;
 * bu yüzden ProductFormRoot boş bir <form id> render eder ve her kart
 * kendi alanlarını `form={formId}` ile ona bağlar. Kaydet çubuğu da aynı
 * forma bağlı bir submit butonu. Sunucu tarafı (productFormSchema,
 * updateProductAction, fiyat hesabı) DEĞİŞMEDİ — aynı alan adları gider.
 *
 * Admin Yenileme Faz 3 — görünüm panelin ortak renk değişkenlerine
 * (`--admin-*`) geçti; Kaydet düğmesi alttaki sabit çubuktan sayfanın
 * üstündeki başlık çubuğuna (ProductTitleBar) taşındı ve "kaydedilmemiş
 * değişiklik" göstergesi eklendi (useFormDirty). Alan adları ve gönderilen
 * veri aynı.
 */

export interface ProductFormValues {
  name: string;
  slug: string;
  sku: string;
  barcode: string;
  models: string[];
  shortDescription: string;
  description: string;
  categoryId: string;
  brandId: string;
  price: number;
  compareAtPrice: number | "";
  stock: number;
  sortOrder: number;
  seoTitle: string;
  seoDescription: string;
}

interface FormCtx {
  formId: string;
  state: ProductFormState;
  pending: boolean;
  /** Başarılı her kayıtta artar (kirli durumu sıfırlamak ve "Kaydedildi" göstermek için). */
  savedCount: number;
}

const ProductFormContext = createContext<FormCtx | null>(null);

function useProductForm(): FormCtx {
  const ctx = useContext(ProductFormContext);
  if (!ctx) throw new Error("ProductForm kartları ProductFormRoot içinde kullanılmalı.");
  return ctx;
}

const fieldClasses =
  "w-full rounded-lg border border-[var(--admin-border)] bg-white px-3 py-2 text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-muted)] focus-visible:border-[var(--admin-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-text)]/15";
const labelClasses = "mb-1.5 block text-sm font-medium text-[var(--admin-text)]";

export function ProductCard({ title, description, children, id }: { title: string; description?: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-36 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
      <h2 className="text-sm font-semibold text-[var(--admin-text)]">{title}</h2>
      {description ? <p className="mt-0.5 text-xs text-[var(--admin-muted)]">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function ProductFormRoot({
  action,
  children,
}: {
  action: (prevState: ProductFormState, formData: FormData) => Promise<ProductFormState>;
  children: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, initialProductFormState);
  const formId = useId();
  // Gönderim bitti ve hata yok → başarılı kayıt sayacı artar.
  const [savedCount, setSavedCount] = useState(0);
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending && !state.error) setSavedCount((count) => count + 1);
    wasPending.current = pending;
  }, [pending, state.error]);
  return (
    <ProductFormContext.Provider value={{ formId, state, pending, savedCount }}>
      {/* Faz 37 — action özniteliği YOK: React 19 başarılı action sonrası formu sıfırlıyordu; istemci tarafı gezinmede kontrollü marka seçimi "— Yok —"a dönüp sonraki kayıtta markayı siliyordu (bkz. submit-without-reset.ts). */}
      <form id={formId} onSubmit={submitWithoutReset(formAction)} className="hidden" />
      {children}
    </ProductFormContext.Provider>
  );
}

/**
 * Ürün videosu — yalnız YouTube bağlantısı (video siteye yüklenmez). Sunucu
 * (productFormSchema) aynı kuralla doğrular ve temiz bağlantıyı yazar; buradaki
 * önizleme yalnız bilgi amaçlı. Videoyu kaldırmak için alan boşaltılıp kaydedilir.
 */
export function ProductVideoCard({ initialVideoUrl }: { initialVideoUrl: string }) {
  const { formId } = useProductForm();
  const [value, setValue] = useState(initialVideoUrl);
  const video = parseYouTubeUrl(value);
  const showError = value.trim() !== "" && !video;
  return (
    <ProductCard id="video" title="Video">
      <label htmlFor={`${formId}-videoUrl`} className={labelClasses}>
        YouTube video bağlantısı
      </label>
      <input
        id={`${formId}-videoUrl`}
        form={formId}
        name="videoUrl"
        type="text"
        inputMode="url"
        placeholder="https://www.youtube.com/watch?v=…"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={showError || undefined}
        aria-describedby={`${formId}-videoUrl-help`}
        className={fieldClasses}
      />
      <p id={`${formId}-videoUrl-help`} className="mt-1 text-xs text-[var(--admin-muted)]">
        YouTube&apos;daki videonun adresini yapıştırın (normal video ya da Shorts).
      </p>
      {showError ? (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {INVALID_YOUTUBE_URL_MESSAGE}
        </p>
      ) : null}
      {video ? (
        <div className="mt-3 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- YouTube küçük resmi (i.ytimg.com), küçük panel önizlemesi; next.config görsel izni gerekmesin. */}
          <img src={youtubeThumbnailUrl(video.id)} alt="" className="h-14 w-24 rounded-md border border-[var(--admin-border)] object-cover" />
          <span className="text-sm text-[var(--admin-text)]">
            Video bağlandı{video.isShort ? " (Shorts, dikey)" : ""}
            <span className="block text-xs text-[var(--admin-muted)]">Kaldırmak için alanı boşaltıp kaydedin.</span>
          </span>
        </div>
      ) : null}
    </ProductCard>
  );
}

export function ProductBasicsCard({ initial }: { initial: Pick<ProductFormValues, "name" | "shortDescription" | "description"> }) {
  const { formId } = useProductForm();
  return (
    <ProductCard title="Temel bilgiler">
      <div className="space-y-4">
        <div>
          <label htmlFor={`${formId}-name`} className={labelClasses}>
            Ürün adı
          </label>
          <input id={`${formId}-name`} form={formId} name="name" type="text" required defaultValue={initial.name} className={fieldClasses} />
        </div>
        <div>
          <label htmlFor={`${formId}-shortDescription`} className={labelClasses}>
            Kısa tanım <span className="font-normal text-[var(--admin-muted)]">(ürün sayfasında başlığın altında)</span>
          </label>
          <input
            id={`${formId}-shortDescription`}
            form={formId}
            name="shortDescription"
            type="text"
            defaultValue={initial.shortDescription}
            className={fieldClasses}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-description`} className={labelClasses}>
            Açıklama
          </label>
          <textarea
            id={`${formId}-description`}
            form={formId}
            name="description"
            rows={7}
            defaultValue={initial.description}
            className={fieldClasses}
          />
          <p className="mt-1 text-xs text-[var(--admin-muted)]">Alt alta yazılan kısa maddeler ürün sayfasında özellik kartı olarak gösterilir.</p>
        </div>
      </div>
    </ProductCard>
  );
}

export function ProductPricingCard({ initial }: { initial: Pick<ProductFormValues, "price" | "compareAtPrice"> }) {
  const { formId } = useProductForm();
  const [price, setPrice] = useState(String(initial.price));
  const [compare, setCompare] = useState(initial.compareAtPrice === "" ? "" : String(initial.compareAtPrice));
  const p = Number(price);
  const c = Number(compare);
  const discount = compare !== "" && c > p && p >= 0 ? Math.round(((c - p) / c) * 100) : null;
  return (
    <ProductCard title="Fiyat">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-price`} className={labelClasses}>
            Satış fiyatı (₺)
          </label>
          <input
            id={`${formId}-price`}
            form={formId}
            name="price"
            type="number"
            min={0}
            step="0.01"
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={fieldClasses}
          />
        </div>
        <div>
          <label htmlFor={`${formId}-compareAtPrice`} className={labelClasses}>
            Eski fiyat (₺) <span className="font-normal text-[var(--admin-muted)]">(opsiyonel)</span>
          </label>
          <input
            id={`${formId}-compareAtPrice`}
            form={formId}
            name="compareAtPrice"
            type="number"
            min={0}
            step="0.01"
            value={compare}
            onChange={(e) => setCompare(e.target.value)}
            className={fieldClasses}
          />
        </div>
      </div>
      <p className="mt-2 text-xs text-[var(--admin-muted)]">
        {discount !== null ? (
          <>
            Mağazada <span className="font-semibold text-[var(--admin-text)]">%{discount} indirim</span> rozeti ve &quot;
            {(c - p).toLocaleString("tr-TR", { style: "currency", currency: "TRY" })} kazanıyorsunuz&quot; satırı otomatik görünür.
          </>
        ) : (
          "Eski fiyat satış fiyatından yüksekse indirim yüzdesi otomatik hesaplanır."
        )}
      </p>
    </ProductCard>
  );
}

export function ProductInventoryCard({
  initial,
  initialTrackInventory,
  hasVariants,
}: {
  initial: Pick<ProductFormValues, "sku" | "barcode" | "stock">;
  initialTrackInventory: boolean;
  hasVariants: boolean;
}) {
  const { formId } = useProductForm();
  // Yalnız uyarı: kontrol hanesi tutmasa da kayıt engellenmez, değer değiştirilmez.
  const [barcode, setBarcode] = useState(initial.barcode);
  const barcodeInvalid = gtinStatus(barcode) === "invalid";
  return (
    <ProductCard
      title="Stok"
      description={hasVariants ? "Bu üründe renk/seçenek varyantları var: satılabilir stok her varyantın kendi stoğudur (aşağıdaki tablo)." : undefined}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${formId}-sku`} className={labelClasses}>
            Stok kodu (SKU)
          </label>
          <input id={`${formId}-sku`} form={formId} name="sku" type="text" required defaultValue={initial.sku} className={fieldClasses} />
        </div>
        <div>
          <label htmlFor={`${formId}-barcode`} className={labelClasses}>
            Barkod <span className="font-normal text-[var(--admin-muted)]">(opsiyonel)</span>
          </label>
          <input
            id={`${formId}-barcode`}
            form={formId}
            name="barcode"
            type="text"
            defaultValue={initial.barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="ör. 8699xxxxxxxxx"
            aria-describedby={barcodeInvalid ? `${formId}-barcode-hint` : undefined}
            className={fieldClasses}
          />
          {barcodeInvalid ? (
            <p id={`${formId}-barcode-hint`} className="mt-1 text-xs text-[#92400e]">
              Kontrol hanesi tutmuyor — barkodu ürün etiketinden kontrol edin.
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor={`${formId}-stock`} className={labelClasses}>
            Adet
          </label>
          <input id={`${formId}-stock`} form={formId} name="stock" type="number" min={0} required defaultValue={initial.stock} className={fieldClasses} />
        </div>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-[var(--admin-text)]">
        <input type="checkbox" form={formId} name="trackInventory" defaultChecked={initialTrackInventory} className="h-4 w-4 rounded border-[#D4D4D8] accent-[var(--admin-text)]" />
        Stok takibi (mağazada &quot;Stokta N adet var&quot; satırı ve stok bitince satış engeli)
      </label>
    </ProductCard>
  );
}

export function ProductSeoCard({
  initial,
  storePathPrefix,
  initialIsActive,
}: {
  initial: Pick<ProductFormValues, "slug" | "seoTitle" | "seoDescription" | "sortOrder" | "name">;
  storePathPrefix: string;
  /** Kayıtlı (sunucudan gelen) yayın durumu; yayındaki ürünün adresi kilitli gelir. Formdaki canlı seçime bağlı değildir. */
  initialIsActive: boolean;
}) {
  const { formId } = useProductForm();
  const [slug, setSlug] = useState(initial.slug);
  const [unlocked, setUnlocked] = useState(false);
  const slugLocked = initialIsActive && !unlocked;
  const [title, setTitle] = useState(initial.seoTitle);
  const [desc, setDesc] = useState(initial.seoDescription);
  return (
    <ProductCard title="Arama motoru görünümü" description="Google'da ve paylaşımlarda nasıl görüneceği.">
      <div className="rounded-lg border border-[#F0F0F2] bg-[#FAFAFA] p-3">
        <p className="truncate text-xs text-[#3F7A3F]">
          {storePathPrefix}/urun/{slug || "urun-adi"}
        </p>
        <p className="mt-0.5 truncate text-base text-[#1A0DAB]">{title || initial.name || "Ürün adı"}</p>
        <p className="mt-0.5 line-clamp-2 text-xs text-[#4D5156]">{desc || "SEO açıklaması girilmezse arama motoru sayfadan bir özet seçer."}</p>
      </div>
      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor={`${formId}-slug`} className={labelClasses}>
            Adres (slug)
          </label>
          <div className="flex items-center gap-2">
            <input
              id={`${formId}-slug`}
              form={formId}
              name="slug"
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              readOnly={slugLocked}
              aria-readonly={slugLocked}
              placeholder="urun-adi"
              className={`${fieldClasses} font-mono min-w-0 ${slugLocked ? "cursor-not-allowed bg-[var(--admin-border-soft)]! text-[var(--admin-muted)]!" : ""}`}
            />
            {slugLocked ? (
              <button type="button" onClick={() => setUnlocked(true)} className={`${adminButtonClasses("secondary")} shrink-0`}>
                Adresi değiştir
              </button>
            ) : null}
          </div>
          {initialIsActive && unlocked ? (
            <NoticeBox tone="warning" className="mt-2">
              Eski adres otomatik olarak yeni adrese yönlendirilir. Google&apos;daki kaydın güncellenmesi birkaç gün sürebilir. Paylaştığınız linkler çalışmaya devam eder.
            </NoticeBox>
          ) : null}
        </div>
        <div>
          <label htmlFor={`${formId}-seoTitle`} className={labelClasses}>
            SEO başlık <span className="font-normal text-[var(--admin-muted)]">(opsiyonel)</span>
          </label>
          <input id={`${formId}-seoTitle`} form={formId} name="seoTitle" type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClasses} />
        </div>
        <div>
          <label htmlFor={`${formId}-seoDescription`} className={labelClasses}>
            SEO açıklama <span className="font-normal text-[var(--admin-muted)]">(opsiyonel)</span>
          </label>
          <textarea
            id={`${formId}-seoDescription`}
            form={formId}
            name="seoDescription"
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className={fieldClasses}
          />
        </div>
        <div className="max-w-[160px]">
          <label htmlFor={`${formId}-sortOrder`} className={labelClasses}>
            Liste sırası
          </label>
          <input id={`${formId}-sortOrder`} form={formId} name="sortOrder" type="number" min={0} defaultValue={initial.sortOrder} className={fieldClasses} />
        </div>
      </div>
    </ProductCard>
  );
}

/** Sağ sütun — durum. "Taslak" = is_active false (ayrı bir durum kolonu YOK). */
export function ProductStatusCard({
  initialIsActive,
  initialPersonalized = false,
}: {
  initialIsActive: boolean;
  /** Faz 30 — kişiye özel — cayma dışı (varsayılan kapalı). */
  initialPersonalized?: boolean;
}) {
  const { formId } = useProductForm();
  const [active, setActive] = useState(initialIsActive);
  return (
    <ProductCard title="Durum">
      <div className="space-y-2">
        {[
          { value: true, label: "Yayında", hint: "Mağazada görünür ve satılır." },
          { value: false, label: "Taslak — yayında değil", hint: "Mağazada görünmez; hazırlık için." },
        ].map((option) => (
          <label
            key={String(option.value)}
            className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm ${
              active === option.value ? "border-[var(--admin-text)] bg-[var(--admin-text)]/[0.04]" : "border-[var(--admin-border)]"
            }`}
          >
            <input
              type="radio"
              checked={active === option.value}
              onChange={() => setActive(option.value)}
              className="mt-0.5 h-4 w-4 accent-[var(--admin-text)]"
            />
            <span>
              <span className="block font-medium text-[var(--admin-text)]">{option.label}</span>
              <span className="block text-xs text-[var(--admin-muted)]">{option.hint}</span>
            </span>
          </label>
        ))}
      </div>
      {active ? <input type="hidden" form={formId} name="isActive" value="on" /> : null}
      {/* Faz 30 — işaret alanı: updateProductAction bu alanı yalnız bu form gönderdiğinde yazar. */}
      <input type="hidden" form={formId} name="personalizedField" value="1" />
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-lg border border-[var(--admin-border)] p-3 text-sm">
        <input
          type="checkbox"
          form={formId}
          name="isPersonalizedNonReturnable"
          defaultChecked={initialPersonalized}
          className="mt-0.5 h-4 w-4 accent-[var(--admin-text)]"
        />
        <span>
          <span className="block font-medium text-[var(--admin-text)]">Kişiye özel — cayma dışı</span>
          <span className="block text-xs text-[var(--admin-muted)]">Tüketicinin isteğiyle kişiye özel hazırlanan ürünlerde cayma hakkı kullanılamayabilir (MSY m.15/1-b). Hukuki danışmanınıza teyit ettirin.</span>
        </span>
      </label>
    </ProductCard>
  );
}

export function ProductOrganizationCard({
  categoryOptions,
  initialCategoryIds,
  initialPrimaryCategoryId,
  brandOptions,
  initialBrandId,
  modelsByBrand,
  initialModels,
}: {
  categoryOptions: CategoryPickerOption[];
  initialCategoryIds: string[];
  initialPrimaryCategoryId: string | null;
  brandOptions: Array<{ id: string; name: string }>;
  initialBrandId: string;
  modelsByBrand: Record<string, string[]>;
  initialModels: string[];
}) {
  const { formId } = useProductForm();
  const [brandId, setBrandId] = useState(initialBrandId);
  const [models, setModels] = useState<string[]>(initialModels);
  const [modelInput, setModelInput] = useState("");
  const suggestions = useMemo(() => (modelsByBrand[brandId] ?? []).filter((m) => !models.includes(m)), [modelsByBrand, brandId, models]);

  function addModel(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    setModels((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setModelInput("");
  }

  return (
    <ProductCard title="Ürün organizasyonu">
      <div className="space-y-5">
        <div>
          <p className={labelClasses}>Kategoriler</p>
          <CategoryPicker options={categoryOptions} initialSelectedIds={initialCategoryIds} initialPrimaryId={initialPrimaryCategoryId} form={formId} />
        </div>
        <div>
          <label htmlFor={`${formId}-brandId`} className={labelClasses}>
            Marka
          </label>
          <select
            id={`${formId}-brandId`}
            form={formId}
            name="brandId"
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            className={fieldClasses}
          >
            <option value="">— Yok —</option>
            {brandOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${formId}-modelInput`} className={labelClasses}>
            Uyumlu modeller
          </label>
          {models.map((model) => (
            <input key={model} type="hidden" form={formId} name="models" value={model} />
          ))}
          <div className="flex gap-2">
            <input
              id={`${formId}-modelInput`}
              type="text"
              value={modelInput}
              onChange={(e) => setModelInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addModel(modelInput);
                }
              }}
              placeholder="ör. TP9 + Enter"
              className={fieldClasses}
            />
            <button
              type="button"
              onClick={() => addModel(modelInput)}
              className="shrink-0 rounded-lg border border-[var(--admin-border)] px-3 text-sm text-[var(--admin-text)] hover:border-[var(--admin-text)]"
            >
              Ekle
            </button>
          </div>
          {models.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {models.map((model) => (
                <li key={model} className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F5] px-2.5 py-1 text-xs text-[var(--admin-text)]">
                  {model}
                  <button
                    type="button"
                    onClick={() => setModels((prev) => prev.filter((m) => m !== model))}
                    aria-label={`${model} modelini kaldır`}
                    className="text-[var(--admin-muted)] hover:text-red-600"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {suggestions.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {suggestions.map((model) => (
                <button
                  key={model}
                  type="button"
                  onClick={() => addModel(model)}
                  className="rounded-full border border-dashed border-[#D4D4D8] px-2.5 py-1 text-xs text-[#52525B] hover:border-[var(--admin-text)]"
                >
                  + {model}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </ProductCard>
  );
}

/**
 * Ana formun (form={formId}) alanlarında kaydedilmemiş değişiklik var mı?
 *
 * Formun gönderilecek verisinin (FormData) açılıştaki hâli saklanır; sayfada
 * bir giriş/değişiklik/tıklama olduğunda o anki hâliyle karşılaştırılır.
 * Yalnız ANA forma bağlı alanlar sayılır: Görseller, Renk ve seçenekler ve
 * Ek ürün alanları kartlarının kendi formları bu forma bağlı olmadığı için
 * (ve kendi düğmeleriyle anında kaydedildikleri için) "kirli" yapmaz.
 * Başarılı kayıtta (savedCount) taban yenilenir. Sayfa açılır açılmaz ya da
 * kayıttan hemen sonra "kaydedilmemiş" yazmaz. `beforeunload` uyarısı
 * bilerek YOKTUR.
 */
function useFormDirty(formId: string, savedCount: number): boolean {
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    const snapshot = () => JSON.stringify([...new FormData(form).entries()].map(([name, value]) => [name, typeof value === "string" ? value : value.name]));
    // Taban: açılışta ve her başarılı kayıttan sonra o anki değerler.
    let baseline = snapshot();
    let frame = 0;
    const check = () => {
      cancelAnimationFrame(frame);
      // Bir sonraki karede: React, durumdan türeyen gizli alanları (kategori, model, durum) yazmış olur.
      frame = requestAnimationFrame(() => setDirty(snapshot() !== baseline));
    };
    // Kayıttan sonra React'in son değerleri yazmasını bekleyip tabanı yenile.
    frame = requestAnimationFrame(() => {
      baseline = snapshot();
      setDirty(false);
    });
    document.addEventListener("input", check, true);
    document.addEventListener("change", check, true);
    document.addEventListener("click", check, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("input", check, true);
      document.removeEventListener("change", check, true);
      document.removeEventListener("click", check, true);
    };
  }, [formId, savedCount]);
  return dirty;
}

/**
 * Sayfanın üstüne yapışık başlık çubuğu (panelin üst çubuğunun hemen altında):
 * geri bağlantısı, ürün adı, durum; sağda kayıt durumu, "Mağazada gör" ve
 * ana forma bağlı Kaydet düğmesi (eski alttaki Kaydet çubuğunun yerine).
 */
export function ProductTitleBar({
  backHref,
  title,
  isActive,
  storefrontUrl,
  saveLabel,
}: {
  backHref: string;
  title: string;
  isActive: boolean;
  /** Ürünün mağazadaki adresi; yalnız yayındaki üründe ve mağazanın yayın sitesi varsa verilir. */
  storefrontUrl: string | null;
  saveLabel: string;
}) {
  const { formId, state, pending, savedCount } = useProductForm();
  const dirty = useFormDirty(formId, savedCount);
  const saved = savedCount > 0 && !dirty && !pending && !state.error;

  return (
    <div className="sticky top-[var(--admin-topbar-height)] z-30 -mx-4 -mt-4 mb-4 border-b border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3 md:-mx-6 md:-mt-6 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={backHref} className="admin-focus shrink-0 rounded text-sm text-[var(--admin-muted)] hover:text-[var(--admin-text)]">
            ← Ürünler
          </Link>
          <h1 className="truncate text-lg font-semibold tracking-tight text-[var(--admin-text)]">{title}</h1>
          {isActive ? <StatusPill variant="success">Yayında</StatusPill> : <StatusPill variant="neutral">Taslak</StatusPill>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div aria-live="polite" className="text-sm">
            {state.error ? (
              <p role="alert" className="text-[#991b1b]">
                {state.error}
              </p>
            ) : dirty ? (
              <p className="text-[var(--admin-muted)]">Kaydedilmemiş değişiklik var</p>
            ) : saved ? (
              <p className="text-[#166534]">Kaydedildi.{state.notice ? ` ${state.notice}` : ""}</p>
            ) : null}
          </div>
          {storefrontUrl ? (
            <a href={storefrontUrl} target="_blank" rel="noreferrer" className={adminButtonClasses("secondary")}>
              Mağazada gör ↗
            </a>
          ) : null}
          <button type="submit" form={formId} disabled={pending} className={adminButtonClasses("primary")}>
            {pending ? "Kaydediliyor…" : saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
