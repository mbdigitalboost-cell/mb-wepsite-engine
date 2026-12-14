"use client";

import { bankTransferPrice, freeShippingClaim, productQualifiesForFreeShipping, type ShippingFeeSettings } from "@/lib/commerce/shipping-fee";
import type { OwnProductionBadge } from "@/lib/commerce/storefront-texts";
import { useEffect, useMemo, useState } from "react";
import { trackAddToCart, trackViewItem } from "@/lib/tracking/store-events";
import Image from "next/image";
import { Check, ImageOff, Minus, Play, Plus, ShoppingCart } from "lucide-react";
import { ProductVideoDialog } from "@/components/commerce/public/product-video-dialog";
import { PatternPicker } from "@/components/commerce/public/pattern-picker";
import { PATTERN_REQUIRED_MESSAGE, selectionRequiresPattern, type StorePattern } from "@/lib/commerce/patterns";
import { youtubeThumbnailUrl, type YouTubeVideo } from "@/lib/commerce/youtube";
import { formatPrice } from "@/lib/utils/format-price";
import { computeConfiguredPrice, displayPriceFor, resolveRequiredAddonIds } from "@/lib/commerce/pricing";
import { FreeShippingProgress } from "@/components/commerce/public/cart/free-shipping-progress";
import { PurchaseInfoBoxes } from "@/components/commerce/public/purchase-info-boxes";
import type { PurchaseInfo } from "@/lib/commerce/purchase-info";
import { formatOptionValue, formatVariantLabel } from "@/lib/commerce/variant-label";
import { useCart, makeCartLineId } from "@/components/commerce/public/cart/cart-context";
import { storefrontDisplayClasses, storefrontMonoClasses } from "@/lib/utils/storefront-typography";
import { getColorSwatch } from "@/lib/utils/color-swatch-map";
import { useWhatsAppProduct } from "@/components/commerce/public/whatsapp/whatsapp-button";
import { activeGalleryImage, galleryImageAlt, galleryImages as buildGallery, imageIdForSelection } from "@/lib/commerce/gallery-selection";
import type {
  PublicOptionGroup,
  PublicProductAddon,
  PublicProductImage,
  PublicProductInventory,
  PublicProductVariant,
} from "@/lib/commerce/public/products";


interface ProductDetailClientProps {
  productId: string;
  productSlug: string;
  productName: string;
  brandName: string | null;
  shortDescription: string | null;
  productPrice: number;
  productCompareAtPrice: number | null;
  /** Ürünün TÜM görselleri, kalıcı mağaza adresiyle (Vitrin V4 B.1); galeri bunların hepsini gösterir. */
  images: PublicProductImage[];
  optionGroups: PublicOptionGroup[];
  variants: PublicProductVariant[];
  addons: PublicProductAddon[];
  inventory: PublicProductInventory | null;
  /** products.models — uyumlu silah modelleri (yalnızca bilgi; siparişe yazılacak bir alan YOK, bkz. aşağıdaki not). */
  models: string[];
  /** Faz 39 — "kendi üretim" rozeti: metni mağazanın ayarından gelir; null ise rozet ve güven kutusu gösterilmez. */
  ownProductionBadge: OwnProductionBadge | null;
  /** Faz 31 — mağazanın kargo ücreti ayarı (sabit 2.000 TL yerine). */
  shippingSettings: ShippingFeeSettings;
  /** Vitrin V1 — sağ kolondaki Kargo / Ödeme / İade kutuları (gerçek ayarlardan; bilgisi olmayan kutu çıkmaz). */
  purchaseInfo: PurchaseInfo;
  /** İade ve Cayma Koşulları sayfası. */
  returnsHref: string;
  /** Ürün videosu (YouTube). null: video yok. Oynatıcı yalnız tıklanınca yüklenir. */
  video: YouTubeVideo | null;
  /** Migration 0081 — mağazanın aktif desenleri; yalnız desen isteyen bir değer seçilince gösterilir. */
  patterns: StorePattern[];
}

/**
 * Faz 25 — Ürün sayfası v4: galeri + satın alma kutusu TEK client bileşende,
 * çünkü ikisi de aynı seçim durumuna bağlı (renk değişince galeri, fiyat,
 * indirim rozeti ve stok satırı birlikte güncellenir).
 *
 * GALERİ KURALI (Vitrin V4 A.2, lib/commerce/gallery-selection.ts + testleri):
 *  - Galeri HER ZAMAN ürünün bütün görsellerini gösterir; seçim daraltmaz.
 *  - Değer seçilince ana görsel o seçime bağlı ilk görsele atlar (önce tam
 *    varyant eşleşmesi — eski variant_id bağı —, sonra seçilen değerin
 *    option_value_id bağı); bağlı görsel yoksa hiçbir şey değişmez.
 *  - Galeri yalnız ürünün hiç görseli yoksa boştur ("Görsel yok").
 *
 * FİYAT/STOK: computeConfiguredPrice (pricing.ts) değişmedi — varyantın
 * kendi price'ı varsa o, yoksa ürünün; compareAtPrice aynı kaynaktan.
 * Stok satırı: track_inventory kapalıysa hiç yok; eşleşen varyant varsa
 * varyant stoğu, yoksa ürün stoğu. Uydurma aciliyet ifadesi yok.
 *
 * GÖRSEL ADRESİ: images[].url kalıcı mağaza adresidir (/gorsel/urun/<id>/<ad>);
 * sepet yine de resolveCartProductImages ile tazeliyor (Faz 7.3 #13).
 *
 * MODELLER: products.models uyumluluk bilgisi olarak hap şeklinde
 * gösteriliyor, SEÇİLEBİLİR DEĞİL — siparişte model kaydedecek bir alan
 * yok; seçtirip kaydetmemek müşteriyi yanıltırdı. Model gerçekten farklı
 * bir ürünse varyant olarak (seçenek grubu) tanımlanmalı.
 */
export function ProductDetailClient({
  productId,
  productSlug,
  productName,
  brandName,
  shortDescription,
  productPrice,
  productCompareAtPrice,
  images,
  optionGroups,
  variants,
  addons,
  inventory,
  models,
  ownProductionBadge,
  shippingSettings,
  purchaseInfo,
  returnsHref,
  video,
  patterns,
}: ProductDetailClientProps) {
  const { addItem, subtotal: cartSubtotal } = useCart();

  const [selectedOptionValueIdByGroup, setSelectedOptionValueIdByGroup] = useState<Record<string, string>>({});
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>(() => resolveRequiredAddonIds(addons));
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [activeImageId, setActiveImageId] = useState<string | null>(null);
  const [videoOpen, setVideoOpen] = useState(false);
  const [selectedPatternId, setSelectedPatternId] = useState<string | null>(null);

  const requiredAddonIds = useMemo(() => new Set(resolveRequiredAddonIds(addons)), [addons]);

  const priced = useMemo(
    () =>
      computeConfiguredPrice({
        productPrice,
        productCompareAtPrice,
        optionGroups,
        variants,
        addons,
        selectedOptionValueIdByGroup,
        selectedAddonIds,
      }),
    [productPrice, productCompareAtPrice, optionGroups, variants, addons, selectedOptionValueIdByGroup, selectedAddonIds],
  );
  const matchedVariant = priced.matchedVariant;

  const allGroupsSelected = optionGroups.every((g) => Boolean(selectedOptionValueIdByGroup[g.id]));
  const hasVariants = variants.length > 0;
  const missingGroups = optionGroups.filter((g) => !selectedOptionValueIdByGroup[g.id]);
  const needsSelection = optionGroups.length > 0 && !allGroupsSelected;
  // Varyantı olan üründe tam seçim bir varyanta çözülmüyorsa satılamaz (sunucu da reddeder).
  const selectionUnavailable = !needsSelection && optionGroups.length > 0 && hasVariants && !matchedVariant;

  const trackInventory = inventory?.trackInventory ?? false;
  const stockCount = matchedVariant ? matchedVariant.stock : inventory?.stock ?? null;
  const showStockLine = trackInventory && stockCount !== null && !(needsSelection && hasVariants);
  const outOfStock = matchedVariant
    ? !matchedVariant.inStock
    : trackInventory && !hasVariants && (inventory?.stock ?? 0) <= 0;
  // Özel desen: desen isteyen değer seçiliyse desen zorunlu (sunucu da reddeder).
  const requiresPattern = selectionRequiresPattern(optionGroups, Object.values(selectedOptionValueIdByGroup));
  const selectedPattern = requiresPattern ? (patterns.find((p) => p.id === selectedPatternId) ?? null) : null;
  const needsPattern = requiresPattern && !selectedPattern;
  const canAddToCart = !needsSelection && !selectionUnavailable && !outOfStock && !needsPattern;

  // Faz 34 — seçim tamamlanmadan ürün kartıyla AYNI vitrin fiyatı (displayPriceFor):
  // önceden ürünün taban fiyatı görünüp renk seçilince varyant fiyatına zıplıyordu.
  const unselectedDisplay = !matchedVariant && hasVariants ? displayPriceFor(productPrice, productCompareAtPrice, variants) : null;
  const shownBase = unselectedDisplay ? unselectedDisplay.price : priced.basePrice;
  const shownCompare = unselectedDisplay ? unselectedDisplay.compareAtPrice : priced.baseCompareAtPrice;
  const shownTotal = shownBase + priced.addonsTotal;
  const transferPrice = purchaseInfo.payments.bankTransfer
    ? bankTransferPrice(shownTotal, { bankTransferDiscountPercent: purchaseInfo.payments.bankTransferDiscountPercent })
    : null;
  const discountPercent = shownCompare && shownCompare > shownBase ? Math.round(((shownCompare - shownBase) / shownCompare) * 100) : null;
  const savings = shownCompare && shownCompare > shownBase ? shownCompare - shownBase : null;
  const qualifiesFreeShipping = productQualifiesForFreeShipping(shownTotal, shippingSettings);

  // Vitrin V2 — WhatsApp butonunun mesajına bu ürünün adı + adresi girer.
  useWhatsAppProduct(productName);

  // Faz 35 — ViewContent / view_item: sayfa açılışında bir kez, etkili (vitrin) fiyatla.
  const viewItemPrice = unselectedDisplay ? unselectedDisplay.price : priced.basePrice;
  useEffect(() => {
    trackViewItem({ id: productId, name: productName, price: viewItemPrice });
    // Yalnız ürün değişince; seçim değişiklikleri yeni bir görüntüleme değildir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);
  const shippingClaim = freeShippingClaim(shippingSettings);
  const lineTotal = priced.totalPrice * quantity;

  const selectionLabel = formatVariantLabel(
    optionGroups
      .map((g) => g.values.find((v) => v.id === selectedOptionValueIdByGroup[g.id])?.value ?? null)
      .filter((value): value is string => value !== null),
  );

  // ---- Galeri ---- (Vitrin V4 A.2: daima bütün görseller; seçim yalnız ana görseli atlatır)
  const galleryImages = useMemo(() => buildGallery(images), [images]);
  const activeImage = activeGalleryImage(galleryImages, activeImageId);
  const valueLabelById = useMemo(
    () => new Map(optionGroups.flatMap((group) => group.values.map((value) => [value.id, formatOptionValue(value.value)] as const))),
    [optionGroups],
  );

  function selectOptionValue(groupId: string, valueId: string) {
    const nextSelection = { ...selectedOptionValueIdByGroup, [groupId]: valueId };
    setSelectedOptionValueIdByGroup(nextSelection);
    // Başka bir değere geçilince seçilen desen temizlenir.
    if (selectedOptionValueIdByGroup[groupId] !== valueId) setSelectedPatternId(null);
    // Yeni seçimin eşleştiği varyant (fiyat motoruyla aynı kural) — eski variant_id bağı için.
    const nextVariant = computeConfiguredPrice({
      productPrice,
      productCompareAtPrice,
      optionGroups,
      variants,
      addons,
      selectedOptionValueIdByGroup: nextSelection,
      selectedAddonIds,
    }).matchedVariant;
    const jumpTo = imageIdForSelection(galleryImages, { matchedVariantId: nextVariant?.id ?? null, changedOptionValueId: valueId });
    if (jumpTo) setActiveImageId(jumpTo);
    setJustAdded(false);
  }

  function toggleAddon(addonId: string) {
    if (requiredAddonIds.has(addonId)) return;
    setSelectedAddonIds((prev) => (prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]));
    setJustAdded(false);
  }

  function handleAddToCart() {
    if (!canAddToCart) return;
    const variantId = matchedVariant?.id ?? null;
    const selectedAddons = addons.filter((a) => selectedAddonIds.includes(a.id));
    addItem(
      {
        lineId: makeCartLineId(productId, variantId, selectedAddonIds, selectedPattern?.id ?? null),
        productId,
        productSlug,
        productName,
        imageUrl: activeImage?.url ?? galleryImages[0]?.url ?? null,
        patternId: selectedPattern?.id ?? null,
        patternName: selectedPattern?.name ?? null,
        variantId,
        variantLabel: selectionLabel,
        addonIds: [...selectedAddonIds],
        addonLabels: selectedAddons.map((a) => `${a.name} (+${formatPrice(a.priceDelta)})`),
        unitPrice: priced.totalPrice,
      },
      quantity,
    );
    // Faz 35 — AddToCart (yalnız çerez onayı + betik yüklüyse; kişisel veri yok).
    trackAddToCart({ id: productId, name: productName, variant: selectionLabel, price: priced.totalPrice, quantity });
    setJustAdded(true);
    setQuantity(1);
  }

  const blockingMessage = needsSelection
    ? `${missingGroups.map((g) => formatOptionValue(g.name)).join(" ve ")} seçin`
    : selectionUnavailable
      ? "Bu seçenek şu an satışta değil"
      : outOfStock
        ? "Bu seçenek şu an stokta yok"
        : needsPattern
          ? PATTERN_REQUIRED_MESSAGE
          : null;

  const addToCartLabel = justAdded ? "Sepete Eklendi ✓" : canAddToCart ? `Sepete Ekle — ${formatPrice(lineTotal)}` : blockingMessage ?? "Sepete Ekle";

  return (
    <>
      {/* Vitrin V1 — masaüstünde galeri biraz daha geniş ve sticky: uzun sağ kolon kaydırılırken galeri ekranda kalır. */}
      <div className="mt-6 grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-12">
        {/* ================= GALERİ ================= */}
        <div className="h-fit lg:sticky lg:top-24">
          <div className="relative aspect-square w-full overflow-hidden rounded-[14px] border border-[#292929] bg-[#171717]">
            {activeImage?.url ? (
              <Image
                key={activeImage.id}
                data-image-id={activeImage.id}
                src={activeImage.url}
                alt={galleryImageAlt(productName, activeImage, valueLabelById)}
                fill
                unoptimized
                priority
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-sm text-[#A3A3A3]">
                <ImageOff size={28} aria-hidden="true" />
                Görsel yok
              </div>
            )}
            {/* Ana görselde yalnız indirim rozeti; "kendi üretim" metni aşağıdaki güven kutusunda gösterilir. */}
            {discountPercent !== null ? (
              <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                <span className={`${storefrontMonoClasses} rounded-md bg-(--store-accent) px-2.5 py-1 text-xs font-bold text-(--store-accent-ink)`}>
                  %{discountPercent} İNDİRİM
                </span>
              </div>
            ) : null}
            {video ? (
              <button
                type="button"
                onClick={() => setVideoOpen(true)}
                data-video-trigger="badge"
                className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-black/65 px-3.5 py-2 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Play size={16} fill="currentColor" aria-hidden="true" />
                Videoyu İzle
              </button>
            ) : null}
          </div>

          {galleryImages.length > 1 || (video && galleryImages.length > 0) ? (
            // Vitrin V1 — mobilde küçük resimler yatay kaydırılır; sm+ ızgara.
            <ul className="-mx-1 mt-3 flex snap-x gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:grid sm:grid-cols-6 sm:overflow-visible sm:px-0 sm:pb-0">
              {video ? (
                <li className="w-16 shrink-0 snap-start sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setVideoOpen(true)}
                    aria-label={`${productName} videosunu izle`}
                    data-video-trigger="thumbnail"
                    className="relative block aspect-square w-full overflow-hidden rounded-lg border-[1.5px] border-[#292929] bg-[#171717] transition-colors hover:border-[#6B6B6B]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- YouTube küçük resmi (i.ytimg.com); next.config görsel izni gerektirmesin, oynatıcı yüklenmez. */}
                    <img src={youtubeThumbnailUrl(video.id)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/30">
                        <Play size={14} fill="currentColor" aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                </li>
              ) : null}
              {galleryImages.map((image, index) => (
                <li key={image.id} className="w-16 shrink-0 snap-start sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveImageId(image.id)}
                    aria-label={`Görsel ${index + 1}: ${galleryImageAlt(productName, image, valueLabelById)}`}
                    aria-current={image.id === activeImage?.id}
                    data-image-id={image.id}
                    className={`relative block aspect-square w-full overflow-hidden rounded-lg border-[1.5px] bg-[#171717] transition-colors ${
                      image.id === activeImage?.id ? "border-(--store-accent-text)" : "border-[#292929] hover:border-[#6B6B6B]"
                    }`}
                  >
                    {image.url ? (
                      <Image src={image.url} alt="" fill unoptimized sizes="80px" className="object-cover object-center" />
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {video ? <ProductVideoDialog video={video} title={productName} open={videoOpen} onClose={() => setVideoOpen(false)} /> : null}

        {/* ================= SATIN ALMA KUTUSU ================= */}
        <div>
          {brandName ? (
            <p className={`${storefrontMonoClasses} text-xs font-semibold uppercase tracking-[0.2em] text-(--store-accent-text-small)`}>{brandName}</p>
          ) : null}
          <h1 className={`${storefrontDisplayClasses} mt-2 text-2xl font-bold leading-tight text-[#F5F5F5] sm:text-3xl`}>{productName}</h1>
          {shortDescription ? <p className="mt-3 text-sm leading-relaxed text-[#A3A3A3]">{shortDescription}</p> : null}

          <div className="mt-5 border-y border-[#292929] py-4">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className={`${storefrontMonoClasses} text-3xl font-bold text-[#F5F5F5] sm:text-4xl`}>{formatPrice(shownTotal)}</span>
              {shownCompare && savings ? (
                <span className={`${storefrontMonoClasses} text-base text-[#6B6B6B] line-through`}>{formatPrice(shownCompare)}</span>
              ) : null}
              {unselectedDisplay?.from ? <span className="text-xs text-[#A3A3A3]">seçeneğe göre değişir</span> : null}
            </div>
            {savings || qualifiesFreeShipping ? (
              <p className="mt-1.5 text-sm font-medium text-[#3FA34D]">
                {[savings ? `${formatPrice(savings)} kazanıyorsunuz` : null, qualifiesFreeShipping ? "Bu ürün ücretsiz kargo" : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
            {/* Vitrin V2 — Havale/EFT fiyatı; seçilen varyant/eklerle (shownTotal) canlı güncellenir. Ayar 0 ya da IBAN yoksa çıkmaz. */}
            {transferPrice !== null ? (
              <p className="mt-1.5 text-sm text-[#A3A3A3]">
                Havale/EFT ile <span className={`${storefrontMonoClasses} font-semibold text-(--store-accent-text)`}>{formatPrice(transferPrice)}</span>{" "}
                <span className="text-[#3FA34D]">(%{purchaseInfo.payments.bankTransferDiscountPercent.toLocaleString("tr-TR")} indirim)</span>
              </p>
            ) : null}
          </div>

          {optionGroups.map((group) => {
            const selected = group.values.find((v) => v.id === selectedOptionValueIdByGroup[group.id]);
            return (
              <div key={group.id} className="mt-6">
                <div className="flex items-center justify-between gap-3">
                  <p className={`${storefrontMonoClasses} text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]`}>{group.name}</p>
                  {selected ? (
                    <p className="text-xs text-[#A3A3A3]">
                      Seçili: <span className="font-medium text-[#F5F5F5]">{formatOptionValue(selected.value)}</span>
                    </p>
                  ) : null}
                </div>
                <div role="radiogroup" aria-label={group.name} className="mt-2.5 flex flex-wrap gap-2.5">
                  {group.values.map((value) => {
                    const isSelected = selected?.id === value.id;
                    const swatch = getColorSwatch(value.value);
                    return (
                      <button
                        key={value.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => selectOptionValue(group.id, value.id)}
                        style={isSelected ? { boxShadow: "0 0 0 3px var(--store-accent-soft)" } : undefined}
                        className={`inline-flex min-h-[44px] items-center gap-2.5 rounded-full border-[1.5px] px-4 text-sm font-medium transition-colors ${
                          isSelected
                            ? "border-(--store-accent) bg-(--store-accent)/10 text-[#F5F5F5]"
                            : "border-[#3A3A3A] bg-[#171717] text-[#A3A3A3] hover:border-(--store-accent-text) hover:text-[#F5F5F5]"
                        }`}
                      >
                        {swatch ? (
                          <span className="h-4 w-4 shrink-0 rounded-full border border-white/25" style={{ backgroundColor: swatch }} aria-hidden="true" />
                        ) : null}
                        {formatOptionValue(value.value)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {requiresPattern ? (
            <PatternPicker
              patterns={patterns}
              selectedId={selectedPattern?.id ?? null}
              onSelect={(id) => {
                setSelectedPatternId(id);
                setJustAdded(false);
              }}
            />
          ) : null}

          {models.length > 0 ? (
            <div className="mt-6">
              <p className={`${storefrontMonoClasses} text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]`}>Uyumlu Silah Modelleri</p>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {models.map((model) => (
                  <li
                    key={model}
                    className={`${storefrontMonoClasses} inline-flex items-center gap-1.5 rounded-full border border-[#292929] bg-[#171717] px-3.5 py-1.5 text-xs font-semibold text-[#F5F5F5]`}
                  >
                    <Check size={12} className="text-(--store-accent-text)" aria-hidden="true" />
                    {model}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {addons.length > 0 ? (
            <div className="mt-6">
              <p className={`${storefrontMonoClasses} text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]`}>Ek Seçenekler</p>
              <ul className="mt-2.5 space-y-2">
                {addons.map((addon) => {
                  const isRequired = requiredAddonIds.has(addon.id);
                  const isChecked = selectedAddonIds.includes(addon.id);
                  const disabled = isRequired || (!addon.inStock && !isChecked);
                  return (
                    <li key={addon.id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        disabled={disabled}
                        onClick={() => toggleAddon(addon.id)}
                        className={`flex w-full items-center gap-3 rounded-[12px] border-[1.5px] p-4 text-left transition-colors ${
                          isChecked ? "border-(--store-accent) bg-(--store-accent)/10" : "border-[#292929] bg-[#171717] hover:border-(--store-accent-text)/60"
                        } ${disabled && !isRequired ? "cursor-not-allowed opacity-50" : ""}`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] ${
                            isChecked ? "border-(--store-accent) bg-(--store-accent) text-(--store-accent-ink)" : "border-[#4A4A46] bg-[#0A0A0A]"
                          }`}
                          aria-hidden="true"
                        >
                          {isChecked ? <Check size={13} strokeWidth={3} /> : null}
                        </span>
                        <span className="flex-1">
                          <span className="block text-sm font-semibold text-[#F5F5F5]">{addon.name}</span>
                          <span className="block text-xs text-[#A3A3A3]">
                            {isRequired ? "Zorunlu seçenek" : !addon.inStock ? "Şu an stokta yok" : "İsteğe bağlı ek"}
                          </span>
                        </span>
                        <span className={`${storefrontMonoClasses} text-sm font-semibold text-[#F5F5F5]`}>+{formatPrice(addon.priceDelta)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {showStockLine ? (
            <p className="mt-6 flex items-center gap-2 text-sm">
              <span className={`h-2 w-2 rounded-full ${stockCount && stockCount > 0 ? "bg-[#3FA34D]" : "bg-red-500"}`} aria-hidden="true" />
              {stockCount && stockCount > 0 ? (
                <span className="text-[#F5F5F5]">Stokta {stockCount} adet var</span>
              ) : (
                <span className="text-red-400">Stokta yok</span>
              )}
            </p>
          ) : null}

          <div className="mt-4 flex items-stretch gap-3">
            <div className="flex h-14 items-center rounded-[12px] border-[1.5px] border-[#3A3A3A] bg-[#171717]">
              <button
                type="button"
                aria-label="Adedi azalt"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-full w-11 items-center justify-center text-[#A3A3A3] hover:text-[#F5F5F5]"
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <span className={`${storefrontMonoClasses} min-w-[2.5ch] text-center text-base text-[#F5F5F5]`}>{quantity}</span>
              <button
                type="button"
                aria-label="Adedi artır"
                onClick={() => setQuantity((q) => q + 1)}
                className="flex h-full w-11 items-center justify-center text-[#A3A3A3] hover:text-[#F5F5F5]"
              >
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              disabled={!canAddToCart}
              onClick={handleAddToCart}
              className={`${storefrontDisplayClasses} inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-[12px] px-5 text-sm font-bold transition-colors sm:text-base ${
                canAddToCart || justAdded
                  ? "bg-(--store-accent) text-(--store-accent-ink) hover:bg-(--store-accent-hover)"
                  : "cursor-not-allowed border-[1.5px] border-[#3A3A3A] bg-[#171717] text-[#A3A3A3]"
              }`}
            >
              {canAddToCart ? <ShoppingCart size={18} aria-hidden="true" /> : null}
              {addToCartLabel}
            </button>
          </div>
          {/* Faz 34 Kısım C — sepete ekledikten sonra: ücretsiz kargoya kalan (sepetin tamamına göre). */}
          {justAdded ? <FreeShippingProgress itemsTotal={cartSubtotal} settings={shippingSettings} className="mt-3" /> : null}

          <ul
            className="mt-6 grid divide-x divide-[#292929] rounded-[12px] border border-[#292929] bg-[#171717] text-center"
            style={{ gridTemplateColumns: `repeat(${ownProductionBadge ? 3 : 2}, minmax(0, 1fr))` }}
          >
            {[
              ...(ownProductionBadge ? [{ title: ownProductionBadge.title, sub: ownProductionBadge.subtitle ?? "" }] : []),
              ...(shippingClaim && shippingSettings.freeShippingThreshold !== null
                ? [{ title: "Ücretsiz Kargo", sub: `${shippingSettings.freeShippingThreshold.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} TL üzeri` }]
                : []),
              { title: "Güvenli Ödeme", sub: "Korumalı alışveriş" },
            ].map((item) => (
              <li key={item.title} className="px-2 py-3">
                <p className={`${storefrontDisplayClasses} text-[11px] font-semibold text-[#F5F5F5] sm:text-xs`}>{item.title}</p>
                {item.sub ? <p className="mt-0.5 text-[11px] text-[#A3A3A3]">{item.sub}</p> : null}
              </li>
            ))}
          </ul>

          {/* Vitrin V1 — güven rozetlerinin altında Kargo / Ödeme / İade; kargo kutusunda sepetteki ücretsiz kargo ilerlemesi (aynı kaynak). */}
          <PurchaseInfoBoxes
            info={purchaseInfo}
            returnsHref={returnsHref}
            shippingExtra={!justAdded && cartSubtotal > 0 ? <FreeShippingProgress itemsTotal={cartSubtotal} settings={shippingSettings} className="mt-2" /> : null}
          />
        </div>
      </div>

      {/* ================= MOBİL SABİT ALT ÇUBUK ================= */}
      <div data-bottom-overlay className="fixed inset-x-0 bottom-0 z-40 border-t border-[#292929] bg-[#0A0A0A]/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className={`${storefrontMonoClasses} text-base font-bold text-[#F5F5F5]`}>{formatPrice(lineTotal)}</p>
            <p className="truncate text-xs text-[#A3A3A3]">{selectionLabel ?? productName}</p>
          </div>
          <button
            type="button"
            disabled={!canAddToCart}
            onClick={handleAddToCart}
            className={`${storefrontDisplayClasses} inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-[12px] px-5 text-sm font-bold ${
              canAddToCart || justAdded ? "bg-(--store-accent) text-(--store-accent-ink)" : "cursor-not-allowed border-[1.5px] border-[#3A3A3A] bg-[#171717] text-[#A3A3A3]"
            }`}
          >
            {justAdded ? "Eklendi ✓" : canAddToCart ? "Sepete Ekle" : blockingMessage ?? "Sepete Ekle"}
          </button>
        </div>
      </div>
    </>
  );
}
