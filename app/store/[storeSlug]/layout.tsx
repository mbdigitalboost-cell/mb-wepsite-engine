import type { Metadata } from "next";
import type { CSSProperties } from "react";
// Faz 37 sonrası — fontlar self-hosted (next/font/local); derleme Google Fonts'a bağlı değil. Bkz. lib/fonts/store-fonts.ts.
import { storeFontClassName, storeFontVariables } from "@/lib/fonts/store-fonts";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { getVisiblePublicCategories } from "@/lib/commerce/public/visible-categories";
import { getPublicStoreProfile } from "@/lib/commerce/public/profile";
import { createSupabaseStorefrontServerClient } from "@/lib/supabase/storefront-server";
import { CartProvider } from "@/components/commerce/public/cart/cart-context";
import { StoreHeader } from "@/components/commerce/public/cart/store-header";
import { StoreAnnouncementBar } from "@/components/commerce/public/store-announcement-bar";
import { getShippingFeeSettings } from "@/lib/commerce/public/shipping-fee-settings";
import { freeShippingClaim } from "@/lib/commerce/shipping-fee";
import { StoreFooter } from "@/components/commerce/public/store-footer";
import { getStoreBrandFallback, resolveStoreLogoUrl } from "@/lib/commerce/public/store-brand-assets";
import { getPublishedLegalDocuments, getSellerIdentity } from "@/lib/legal/store-legal";
import { LEGAL_PAGE_LINKS } from "@/lib/legal/links";
import { CookieConsent } from "@/components/commerce/public/consent/cookie-consent";
import { getStoreTrackingSettings } from "@/lib/tracking/store-tracking-server";
import { activeTools } from "@/lib/tracking/store-tracking";
import { storeBase } from "@/lib/sites/store-href";
import { getReturnsEnabled } from "@/lib/commerce/returns/service";
import { getStorefrontTexts } from "@/lib/commerce/public/storefront-texts";
import { getStorefrontShowcase } from "@/lib/commerce/public/storefront-showcases";
import { storeThemeStyle } from "@/lib/commerce/public/store-theme";
import { getWelcomeDiscountPercent } from "@/lib/commerce/welcome-discount";
import { bankTransferDiscountPercent } from "@/lib/commerce/shipping-fee";
import { WhatsAppProvider } from "@/components/commerce/public/whatsapp/whatsapp-button";
import { siteHostFromOrigin, whatsappDefaultMessage, whatsappNumberFromProfile } from "@/lib/commerce/whatsapp";
import { getCurrentSite } from "@/lib/sites/current";

/**
 * Site geneli tasarım sistemi — bu route ağacının TEK font yükleme noktası
 * (bkz. lib/utils/storefront-typography.ts'in kendi doc comment'i: önceden
 * ~15+ dosya kendi Space_Grotesk/Inter next/font/google çağrısını
 * yapıyordu, merkezi bir nokta YOKTU). `variable` seçeneği next/font/
 * google'ın kendi mekanizması — her biri sadece aşağıdaki wrapper div'e
 * (ve onun tüm çocuklarına) scoped bir CSS değişkeni set ediyor, admin
 * paneli/Petra'yı hiç etkilemiyor. Gerçek font-family ataması globals.css'in
 * `@theme inline` bloğundaki --font-store-display/body/mono -> Tailwind
 * font-store-* utility eşlemesiyle oluyor.
 */

/**
 * Per-store tab title. Without this, every /store/[storeSlug]/** page
 * inherited the root layout's generic "MB Digital Boost" title (and,
 * separately, the root's favicon — fixed in the same pass, see
 * app/icon.png / app/favicon.ico / app/apple-icon.png) — a leftover from
 * before the public storefront existed. Each store's browser tab should
 * read as its own site, not as the internal panel.
 *
 * Cheap: getStoreBySlug already runs again in each page's own render (it
 * needs the resolved store id for its own queries) — Next dedupes fetch
 * calls per request when the underlying client uses fetch, but this
 * Supabase client may not, so this is a second small query, not a free
 * one. Acceptable here: it's a single anon-role SELECT against a narrow
 * view (store_public_stores), same cost class as one of this route
 * tree's existing queries.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}): Promise<Metadata> {
  const { storeSlug } = await params;
  const store = await getStoreBySlug(storeSlug);
  const profile = store ? await getPublicStoreProfile(store.id) : null;

  return {
    title: {
      absolute: store?.name ?? "Mağaza",
    },
    // FAZ 10 — only set when a store has actually uploaded a favicon;
    // `icons: undefined` here means "not specified at this level", which
    // Next's metadata merging treats as "inherit the root layout's own
    // file-based icons" (app/icon.png/favicon.ico/apple-icon.png) — this
    // is exactly the required fallback, not an accidental omission, and
    // it's what keeps every OTHER store (and Petra, a completely separate
    // route tree) rendering its existing favicon unchanged.
    //
    // Faz 24 — DB'de favicon yoksa mağazaya özel repo yedeği
    // (lib/commerce/public/store-brand-assets.ts). Yalnızca /store/** altını
    // etkiler; kök app/favicon.ico (panel + Petra) DEĞİŞMEDİ.
    icons: resolveStoreIcons(storeSlug, profile?.faviconUrl ?? null),
  };
}

function resolveStoreIcons(storeSlug: string, faviconUrl: string | null): Metadata["icons"] {
  if (faviconUrl) return { icon: faviconUrl, apple: faviconUrl };
  const fallback = getStoreBrandFallback(storeSlug);
  if (!fallback) return undefined;
  return {
    icon: [
      { url: fallback.favicon, sizes: "48x48" },
      { url: fallback.icon192, type: "image/png", sizes: "192x192" },
      { url: fallback.icon, type: "image/png", sizes: "512x512" },
    ],
    shortcut: fallback.favicon,
    apple: { url: fallback.appleIcon, sizes: "180x180" },
  };
}

/**
 * FAZ 1 (mağaza sepeti/configurator) — now also resolves the store a
 * second time (see generateMetadata's own comment above for why a second
 * small query here is an accepted cost, not an oversight) to mount
 * CartProvider (keyed by storeSlug, see cart-context.tsx) and StoreHeader
 * around every page in this route tree. A store that fails to resolve
 * here (deleted/renamed between requests, or slug simply doesn't exist)
 * falls through to `children` rendering the page's OWN notFound() —
 * every page under this tree already re-resolves the store itself and
 * calls notFound(), so this layout doesn't duplicate that 404 logic, it
 * just renders bare `children` (no header) rather than guessing a name.
 */
/**
 * Vitrin V2 — vitrin her zaman koyu zeminlidir; `text-foreground` kullanan eski
 * vitrin metinleri (adres formu etiketleri vb.) sistem AÇIK temadayken koyu
 * yazı → okunmaz oluyordu. Mağaza ağacında ön/arka plan değişkenleri koyu
 * temaya sabitlenir (panel ve Petra bu layout'u kullanmaz).
 */
const STORE_DARK_SURFACE = { "--foreground": "#F5F5F5", "--background": "#0A0A0A" } as CSSProperties;

export default async function StoreLayout({
  children,
  params,
}: {
  children: LayoutProps<"/store/[storeSlug]">["children"];
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;
  const store = await getStoreBySlug(storeSlug);

  if (!store) return children;

  // FAZ 5.1 — the ONLY reason this layout now reads the auth session
  // (previously every app/store/** read went through the cookie-less
  // public client only). Storefront pages already render dynamically
  // per-request today (no page in this tree opts into `revalidate`/static
  // generation — Next 15+'s fetch caching defaults to off, and none of the
  // Supabase reads here are native `fetch()` calls the old cache model
  // could even apply to), so this doesn't newly make anything dynamic that
  // wasn't already.
  const supabase = await createSupabaseStorefrontServerClient();
  const [
    {
      data: { user },
    },
    allCategories,
    profile,
    shippingSettings,
    legalDocuments,
    seller,
    trackingSettings,
    returnsEnabled,
    storefrontTexts,
    welcomeDiscountPercent,
  ] = await Promise.all([
    supabase.auth.getUser(),
    // Vitrin V1 — menü/footer yalnız aktif ürünü olan kategorileri gösterir (boş kategori sayfasına götürmez).
    getVisiblePublicCategories(store.id),
    getPublicStoreProfile(store.id),
    getShippingFeeSettings(store.id),
    getPublishedLegalDocuments(store.id),
    getSellerIdentity(store.id),
    // Faz 35 — bu mağazanın takip ayarı (başka mağazanın kimliği asla yüklenmez).
    getStoreTrackingSettings(store.id),
    // Faz 37 — "Kolay İade" iddiası yalnız iade açıkken.
    getReturnsEnabled(store.id),
    // Faz 39 — duyuru şeridinin mağazaya özel maddeleri (boşsa gösterilmez).
    getStorefrontTexts(store.id),
    // Vitrin V2 — header'daki "İlk siparişe %X" (0 ise gösterilmez).
    getWelcomeDiscountPercent(store.id),
  ]);

  // FAZ 6.1 — hamburger menu shows top-level categories only (a flat,
  // simple list per that phase's own "basit bir panel" spec); getPublicCategories
  // returns every category (top-level AND children — see its own comment),
  // same query kategori/[categorySlug]/page.tsx already uses, just filtered
  // here rather than reinventing a new "top-level only" query.
  const topLevelCategories = allCategories.filter((category) => category.parentId === null);
  // Faz 24 — header + footer logosu: önce store_profiles.logo_url, yoksa repo yedeği.
  const logoUrl = resolveStoreLogoUrl(storeSlug, profile?.logoUrl);
  // Vitrin V2 — WhatsApp butonu: numara mağazanın profilinden (admin → Mağaza → Profil → WhatsApp); yoksa buton yok.
  const whatsappNumber = whatsappNumberFromProfile(profile?.socialLinks.whatsapp);
  const whatsappMessage = whatsappDefaultMessage(siteHostFromOrigin(getCurrentSite().canonicalOrigin));

  return (
    <div
      className={`${storeFontClassName} font-store-body`}
      // Vitrin V2 — mağazanın vurgu rengi teması (yoksa globals.css varsayılanı).
      style={{ ...storeFontVariables, ...STORE_DARK_SURFACE, ...storeThemeStyle(getStorefrontShowcase(storeSlug)?.theme) }}
    >
      <CartProvider storeSlug={storeSlug}>
        <WhatsAppProvider number={whatsappNumber} defaultMessage={whatsappMessage}>
          {/* FAZ 7.3 follow-up — site geneli, sabit içerikli duyuru şeridi; bkz. kendi dosyasının doc comment'i. */}
          <StoreAnnouncementBar
            freeShippingClaim={freeShippingClaim(shippingSettings)}
            returnsEnabled={returnsEnabled}
            storeItems={storefrontTexts.announcementItems}
            bankTransferDiscountPercent={bankTransferDiscountPercent(shippingSettings)}
          />
          <StoreHeader
            storeSlug={storeSlug}
            storeName={store.name}
            logoUrl={logoUrl}
            isLoggedIn={Boolean(user)}
            categories={topLevelCategories}
            welcomeDiscountPercent={welcomeDiscountPercent}
          />
          {children}
          {/* Faz 24 — site geneli footer (önceden yalnızca ana sayfada vardı). */}
          <StoreFooter
            storeSlug={storeSlug}
            storeName={store.name}
            logoUrl={logoUrl}
            categories={topLevelCategories}
            legal={{
              // Faz 33 — yalnız yayımlanmış metinler; /iletisim satıcı kaydı varsa.
              links: LEGAL_PAGE_LINKS.filter((link) => (link.kind ? legalDocuments.has(link.kind) : Boolean(seller))),
              seller: seller ? { legalName: seller.legalName, address: seller.address, phone: seller.phone, email: seller.email } : null,
              etbis: seller && (seller.etbisInfo || seller.etbisUrl) ? { info: seller.etbisInfo, url: seller.etbisUrl } : null,
            }}
            showCookiePreferences={activeTools(trackingSettings).any}
          />
          {/*
            Faz 35 — çerez bandı + tercih paneli + betik kapısı. Takip betikleri
            (Meta Pixel / GA4 / Google Ads) YALNIZ bu bileşenden ve ziyaretçinin
            onayından sonra yüklenir; hiçbir araç açık değilse hiçbir şey render
            edilmez. Panel ve Petra bu layout'u kullanmaz.
          */}
          <CookieConsent
            storeSlug={storeSlug}
            settings={trackingSettings}
            cookiePolicyHref={legalDocuments.has("cookies") ? `${storeBase(storeSlug)}/cerez-politikasi` : null}
          />
        </WhatsAppProvider>
      </CartProvider>
    </div>
  );
}
