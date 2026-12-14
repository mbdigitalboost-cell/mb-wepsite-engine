"use client";

import { computeShippingCharges, type ShippingFeeSettings } from "@/lib/commerce/shipping-fee";
import { storeBase, storeHref } from "@/lib/sites/store-href";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { formatPrice } from "@/lib/utils/format-price";
import { storefrontMonoClasses } from "@/lib/utils/storefront-typography";
import { storefrontButtonClasses } from "@/lib/utils/storefront-button-classes";
import { useCart } from "@/components/commerce/public/cart/cart-context";
import { patternLabel } from "@/lib/commerce/patterns";
import { isLinePersonalized, PERSONALIZED_NO_WITHDRAWAL_NOTE } from "@/lib/commerce/returns/eligibility";
import { refreshCartPricesAction, resolveCartProductImages } from "./actions";
import { planCartRefresh, priceChangeNote, removalNote } from "@/lib/commerce/cart-refresh";
import { FreeShippingProgress } from "@/components/commerce/public/cart/free-shipping-progress";
import { CheckoutForm, type CompletedOrderSummary, type InitialCustomer, type SavedAddress } from "./checkout-form";

/**
 * FAZ 1 (mağaza sepeti/configurator) — item list renders purely from
 * CartContext's localStorage-backed state, no server query of its own
 * (every display field was already snapshotted into each CartItem at
 * add-time — see cart-context.tsx's own comment on why).
 *
 * FAZ 2 (sipariş) — CheckoutForm is ALWAYS rendered here, not only in the
 * non-empty branch: it needs to keep showing its own success confirmation
 * even after a successful order clears the cart (see its own comment on
 * why that ordering matters) — so it owns its own "success / empty /
 * form" decision independently of this component's item-list rendering.
 *
 * BUG FIX — kırık ürün görseli. item.imageUrl sepete eklenme ANINDA
 * snapshotlanan bir Supabase Storage SIGNED URL — 1 saat sonra süresi
 * doluyor (bkz. actions.ts'teki resolveCartProductImages'ın kendi doc
 * comment'i, tam kök neden analizi orada). Mount olduğunda ve sepetteki
 * ÜRÜN KÜMESİ değiştiğinde (miktar değişikliklerinde DEĞİL — gereksiz
 * yeniden istek olmasın diye productIdsKey sadece benzersiz productId
 * setini temsil ediyor) bu action'ı çağırıp TAZE imzalı URL'ler istiyor;
 * `freshImageUrls[item.productId]` artık `item.imageUrl`'den ÖNCELİKLİ —
 * eski alan sadece action henüz dönmeden ÖNCEKİ ilk boyamada kısa süreli
 * bir fallback (genelde o an için de hâlâ geçerlidir, sepete yeni
 * eklenmiş bir üründe).
 */
export function CartList({
  storeSlug,
  initialCustomer,
  savedAddresses,
  cardPaymentEnabled,
  completedOrder,
  shippingSettings,
  legal,
  bankTransferAvailable,
}: {
  storeSlug: string;
  initialCustomer: InitialCustomer | null;
  savedAddresses: SavedAddress[];
  /** Faz 40 (ek) — bkz. CheckoutForm'un aynı adlı prop'u. */
  bankTransferAvailable: boolean;
  /** Faz 22 — bkz. CheckoutForm'un aynı adlı prop'ları; burada sadece geçiriliyor. */
  cardPaymentEnabled: boolean;
  completedOrder: CompletedOrderSummary | null;
  /** Faz 31 — mağazanın kargo ücreti ayarı (sunucudan). */
  shippingSettings: ShippingFeeSettings;
  /** Faz 33 — bkz. CheckoutForm'un aynı adlı prop'u. */
  legal: { required: boolean; kvkkHref: string | null };
}) {
  const { items, subtotal, removeItem, setQuantity, applyServerRefresh } = useCart();
  // Faz 31 — gösterim amaçlı; tutar sipariş anında sunucuda yeniden hesaplanır.
  const charges = computeShippingCharges({ itemsTotal: subtotal, discountAmount: 0, paymentMethod: null, settings: shippingSettings });

  const [freshImageUrls, setFreshImageUrls] = useState<Record<string, string | null>>({});

  // Faz 34 Kısım B — sepet fiyatı ekleme anındaki değerle saklanır; sayfa
  // açılınca her satır sunucuda (sipariş ile aynı kurallar) yeniden
  // fiyatlanır. Fiyatı değişen satırda not, satılamayan satır sebebiyle çıkar.
  const [priceNotes, setPriceNotes] = useState<Record<string, string>>({});
  const [removedNotes, setRemovedNotes] = useState<string[]>([]);
  const refreshKey = JSON.stringify(
    items.map((item) => [item.lineId, item.productSlug, item.variantId, item.addonIds, item.unitPrice, item.productName, item.patternId ?? null]),
  );

  useEffect(() => {
    const snapshot = JSON.parse(refreshKey) as Array<[string, string, string | null, string[], number, string, string | null]>;
    if (snapshot.length === 0) return;
    let cancelled = false;
    refreshCartPricesAction(
      storeSlug,
      snapshot.map(([lineId, productSlug, variantId, addonIds, , , patternId]) => ({ lineId, productSlug, variantId, addonIds, patternId })),
    )
      .then((results) => {
        if (cancelled) return;
        const plan = planCartRefresh(
          snapshot.map(([lineId, , , , unitPrice, productName]) => ({ lineId, unitPrice, productName })),
          results,
        );
        if (plan.priceUpdates.length === 0 && plan.removals.length === 0) return;
        setPriceNotes((previous) => ({
          ...previous,
          ...Object.fromEntries(plan.priceUpdates.map((update) => [update.lineId, priceChangeNote(update.previousPrice, update.unitPrice, formatPrice)])),
        }));
        setRemovedNotes((previous) => [...previous, ...plan.removals.map((removal) => removalNote(removal.productName, removal.reason))]);
        applyServerRefresh(
          new Map(plan.priceUpdates.map((update) => [update.lineId, update.unitPrice])),
          new Set(plan.removals.map((removal) => removal.lineId)),
        );
      })
      .catch(() => {
        // Ağ hatası: sepet olduğu gibi kalır; ödeme adımı tutarı yine sunucudan alır (Faz 32).
      });
    return () => {
      cancelled = true;
    };
  }, [storeSlug, refreshKey, applyServerRefresh]);
  const productIdsKey = [...new Set(items.map((item) => item.productId))].sort().join(",");

  useEffect(() => {
    if (!productIdsKey) return;
    let cancelled = false;

    resolveCartProductImages(storeSlug, productIdsKey.split(",")).then((result) => {
      if (!cancelled) setFreshImageUrls(result);
    });

    return () => {
      cancelled = true;
    };
    // items kasıtlı olarak değil, productIdsKey (benzersiz productId kümesinin
    // kararlı bir temsili) dependency — miktar değişikliklerinde gereksiz
    // yeniden istek atılmasın diye.
  }, [storeSlug, productIdsKey]);

  /*
   * KRİTİK BUG FİX (acil devir metni) — gerçek bir test siparişiyle
   * doğrulanmış: önceki turda (devir metni v2, "Sepet" bölümü) bu
   * bileşen İKİ AYRI, yapısal olarak FARKLI `return` dalına bölünmüştü
   * (biri "Sepetiniz boş" + CheckoutForm, öbürü iki-sütunlu grid +
   * CheckoutForm) — ikisinde de <CheckoutForm/> VARDI ama React ağacında
   * FARKLI bir derinlik/konumdaydı. Sipariş başarıyla oluşunca
   * CheckoutForm kendi içinde clear() çağırıp sepeti boşaltıyor,
   * items.length 0'a düşüyor, CartList bu YÜZDEN "boş sepet" dalına
   * geçiyor — React, iki dal yapısal olarak farklı olduğu için
   * CheckoutForm'u UNMOUNT edip YENİDEN MOUNT ediyor, bu da onun kendi
   * useActionState state'ini (status: "success") SIFIRLIYOR. Yeniden
   * mount edilen CheckoutForm artık hem "success" durumunu bilmiyor HEM
   * items.length===0 görüyor, kendi "if (items.length===0) return null"
   * satırına düşüp HİÇBİR ŞEY render etmiyor — müşteri sipariş kodunu
   * hiç göremiyor.
   *
   * FİX: CheckoutForm'un üstteki orijinal (Faz 2) yorumda açıkça
   * belirtilen kendi invaryantı geri getirildi — "ALWAYS rendered here,
   * not only in the non-empty branch" — TEK bir `return`, CheckoutForm
   * items.length'e göre dallanan bir conditional'ın İÇİNDE değil, HER
   * ZAMAN aynı, sabit JSX konumunda (bu div'in doğrudan, koşulsuz
   * çocuğu). Sadece üst kısım (ürün listesi + özet KARTI vs. "Sepetiniz
   * boş" mesajı) items.length'e göre değişiyor — CheckoutForm'un
   * KENDİSİ hiçbir zaman unmount/remount olmuyor, state'i (success dahil)
   * her zaman korunuyor. İki sütunlu tasarım (önceki turun eklediği)
   * AYNEN kaldı, sadece CheckoutForm'un konumu sabitlendi.
   */
  return (
    <div className="mt-6">
      {removedNotes.length > 0 ? (
        <div role="status" className="mb-4 space-y-1 rounded-[12px] border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          {removedNotes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      ) : null}
      {/* Faz 34 Kısım C — ücretsiz kargoya kalan (Faz 31 kuralı; sınır yoksa görünmez). */}
      {items.length > 0 ? <FreeShippingProgress itemsTotal={subtotal} settings={shippingSettings} className="mb-4" /> : null}
      {items.length === 0 ? (
        <div>
          <p className="text-sm text-[#A3A3A3]">Sepetiniz boş.</p>
          <Link href={storeHref(storeSlug)} className="mt-3 inline-block text-sm text-(--store-accent-text) underline-offset-2 hover:text-(--store-accent-text-hover) hover:underline">
            ← Alışverişe devam et
          </Link>
        </div>
      ) : (
        /*
         * Devir metni v2 — kanvasta (Sepet.dc.html) iki sütunlu düzen: sol
         * ürün listesi, sağ sticky "Sipariş Özeti" kartı. Checkout gerçek
         * kodda AYRI bir /odeme sayfası DEĞİL (kanvas bunu varsayıyordu) —
         * aynı sayfada, bu grid'in ALTINDA (aşağıdaki sabit CheckoutForm
         * konumunda), kendi adım state'iyle (step 1/2) akıyor. Bu yüzden
         * "Ödemeye Geç" pill butonu, var olmayan bir sayfaya gitmek
         * yerine AYNI sayfadaki checkout formuna (#checkout-form,
         * aşağıda) kaydırıyor.
         */
        <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          <ul className="divide-y divide-[#292929] rounded-[14px] border border-[#292929] bg-[#171717]">
            {items.map((item) => (
              <li key={item.lineId} className="flex flex-wrap items-start gap-4 p-4">
                <div className="relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-[10px] border border-[#292929] bg-[#0A0A0A]">
                  {(() => {
                    // Henüz çözülmemiş (key hiç yok) -> eski snapshot fallback.
                    // Çözülmüş ama null -> ürünün gerçekten görseli yok, HİÇ
                    // görsel gösterme (sahte/kırık bir src göstermektense boş
                    // kutu daha doğru, product-grid.tsx'in kendi ImageOff
                    // deseniyle tutarlı bir "görsel yok" durumu).
                    const freshUrl = freshImageUrls[item.productId];
                    const displayUrl = item.productId in freshImageUrls ? freshUrl : item.imageUrl;
                    return displayUrl ? (
                      <Image src={displayUrl} alt={item.productName} fill unoptimized sizes="92px" className="object-cover" />
                    ) : null;
                  })()}
                </div>

                <div className="min-w-0 flex-1">
                  <Link
                    href={`${storeBase(storeSlug)}/urun/${item.productSlug}`}
                    className="font-medium text-[#F5F5F5] hover:underline"
                  >
                    {item.productName}
                  </Link>
                  {item.variantLabel ? <p className="mt-0.5 text-xs text-[#A3A3A3]">{item.variantLabel}</p> : null}
                  {item.patternName ? <p className="mt-0.5 text-xs text-[#A3A3A3]">{patternLabel(item.patternName)}</p> : null}
                  {isLinePersonalized(false, [], item.patternName) ? <p data-personalized-note className="mt-0.5 text-xs text-[#A3A3A3]">{PERSONALIZED_NO_WITHDRAWAL_NOTE}</p> : null}
                  {item.addonLabels.length > 0 ? (
                    <p className="mt-0.5 text-xs text-[#A3A3A3]">{item.addonLabels.join(", ")}</p>
                  ) : null}
                  {priceNotes[item.lineId] ? <p className="mt-1 text-xs text-amber-300">{priceNotes[item.lineId]}</p> : null}

                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex items-center rounded-full border-[1.5px] border-[#3A3A3A]">
                      <button
                        type="button"
                        aria-label="Adedi azalt"
                        onClick={() => setQuantity(item.lineId, item.quantity - 1)}
                        className="px-2.5 py-1 text-sm text-[#A3A3A3] hover:text-[#F5F5F5]"
                      >
                        −
                      </button>
                      <span className={`${storefrontMonoClasses} min-w-[2ch] px-1.5 text-center text-sm text-[#F5F5F5]`}>{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Adedi artır"
                        onClick={() => setQuantity(item.lineId, item.quantity + 1)}
                        className="px-2.5 py-1 text-sm text-[#A3A3A3] hover:text-[#F5F5F5]"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.lineId)}
                      className="text-xs text-[#A3A3A3] underline-offset-2 hover:text-red-400 hover:underline"
                    >
                      Kaldır
                    </button>
                  </div>
                </div>

                <div className="whitespace-nowrap text-right text-sm">
                  <p className={`${storefrontMonoClasses} text-[#F5F5F5]`}>{formatPrice(item.unitPrice * item.quantity)}</p>
                  {item.quantity > 1 ? <p className="text-xs text-[#A3A3A3]">{formatPrice(item.unitPrice)} / adet</p> : null}
                </div>
              </li>
            ))}
          </ul>

          {/*
           * Sağ sütun — sticky "Sipariş Özeti". Faz 31: kargo satırı mağaza
           * ayarından (lib/commerce/shipping-fee.ts) — sipariş anında
           * createOrderAction AYNI fonksiyonla sunucuda yeniden hesaplar.
           * Kapıda ödeme ücreti ödeme yöntemine bağlı olduğu için ödeme
           * adımındaki özette gösterilir.
           */}
          <div className="rounded-[14px] border border-[#292929] bg-[#171717] p-6 lg:sticky lg:top-6">
            <p className={`${storefrontMonoClasses} text-sm font-semibold text-[#F5F5F5]`}>Sipariş Özeti</p>
            <div className="mt-4 flex justify-between text-sm text-[#A3A3A3]">
              <span>Ara Toplam</span>
              <span className={storefrontMonoClasses}>{formatPrice(subtotal)}</span>
            </div>
            <div className="mt-3 flex justify-between text-sm text-[#A3A3A3]">
              <span>Kargo</span>
              {charges.freeShipping ? (
                <span className={`${storefrontMonoClasses} text-[#3FA34D]`}>Ücretsiz</span>
              ) : (
                <span className={storefrontMonoClasses}>{formatPrice(charges.shippingFee)}</span>
              )}
            </div>
            {charges.amountToFreeShipping !== null ? (
              <p className="mt-2 text-xs text-[#A3A3A3]">Ücretsiz kargo için {formatPrice(charges.amountToFreeShipping)} daha ekleyin.</p>
            ) : null}
            <hr className="my-4 border-[#292929]" />
            <div className="flex items-center justify-between">
              <span className={`${storefrontMonoClasses} text-sm font-semibold text-[#F5F5F5]`}>Genel Toplam</span>
              <span className={`${storefrontMonoClasses} text-xl font-semibold text-(--store-accent-text)`}>{formatPrice(charges.grandTotal)}</span>
            </div>
            {/* Faz 32 — kod/hesaba tanımlı indirim ödeme adımında sunucuda doğrulanıp özette gösterilir. */}
            <p className="mt-3 text-xs text-[#737373]">İndirim kodunuzu ödeme adımında uygulayabilirsiniz.</p>
            <a href="#checkout-form" className={`${storefrontButtonClasses} mt-5 w-full`}>
              Ödemeye Geç
            </a>
          </div>
        </div>
      )}

      <CheckoutForm
        storeSlug={storeSlug}
        initialCustomer={initialCustomer}
        savedAddresses={savedAddresses}
        cardPaymentEnabled={cardPaymentEnabled}
        completedOrder={completedOrder}
        shippingSettings={shippingSettings}
        legal={legal}
        bankTransferAvailable={bankTransferAvailable}
      />
    </div>
  );
}
