"use client";

import { storeBase, storeHref } from "@/lib/sites/store-href";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Crosshair, Search, ShoppingCart, User, X } from "lucide-react";
import type { PublicCategory } from "@/lib/commerce/public/categories";
import { storefrontDisplayClasses, storefrontMonoClasses } from "@/lib/utils/storefront-typography";
import { STORE_CONTENT_WIDTH } from "@/components/commerce/public/store-container";
import { useCart } from "./cart-context";
import { StoreMobileMenu } from "./store-mobile-menu";

/** Masaüstünde (lg) sığan kategori sayısı; fazlası xl'de görünür, lg'de "Tüm Kategoriler" bağlantısı çıkar. */
const LG_VISIBLE_CATEGORIES = 3;

/**
 * FAZ 1 → Vitrin V1 — mağazanın kalıcı header'ı (app/store/[storeSlug]/layout.tsx,
 * tüm /store/[storeSlug]/** sayfaları). Tenant-bağımsız: her şey prop.
 *
 * Masaüstü (lg+): logo · yatay kategori menüsü (yalnız aktif ürünü olan üst
 * kategoriler — layout'ta süzülür) · vurgulu "Silahını Seç" · arama ·
 * Giriş Yap + vurgulu Üye Ol ("İlk siparişe %X") ya da girişliyse Hesabım ·
 * Sepetim (adet). Mobilde hesap için kişi ikonu. Mobil: hamburger (StoreMobileMenu) korunur,
 * aramaya ikonla ulaşılır.
 *
 * Arama: ikon bir panel açar; form düz GET ile /ara?q=… sayfasına gider
 * (JS olmadan da çalışır). En az 2 karakter (sayfa da ayrıca doğrular).
 *
 * FAZ 10 — `logoUrl` varsa logo görseli, yoksa mağaza adı.
 */
export function StoreHeader({
  storeSlug,
  storeName,
  logoUrl,
  isLoggedIn,
  categories,
  welcomeDiscountPercent = 0,
}: {
  storeSlug: string;
  storeName: string;
  /** FAZ 10 — resolved server-side (layout.tsx) from lib/commerce/public/profile.ts. `null` when the store hasn't uploaded a logo. */
  logoUrl: string | null;
  /** FAZ 5.1 — resolved server-side (layout.tsx) since this is a client component with no session access of its own. */
  isLoggedIn: boolean;
  /** Üst kategoriler (parentId === null), yalnız aktif ürünü olanlar — layout.tsx'te süzülür. */
  categories: PublicCategory[];
  /** Vitrin V2 — hoş geldin indirimi (%); 0 ise "Üye Ol" altındaki "İlk siparişe %X" çıkmaz. */
  welcomeDiscountPercent?: number;
}) {
  const { itemCount } = useCart();
  const pathname = usePathname();
  // Arama paneli açıldığı sayfaya bağlı: sayfa değişince kendiliğinden kapanır (effect içinde setState yok).
  const [searchOpenOn, setSearchOpenOn] = useState<string | null>(null);
  const searchOpen = searchOpenOn === pathname;
  const closeSearch = () => setSearchOpenOn(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const base = storeBase(storeSlug);

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSearch();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [searchOpen]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const silahiniSecHref = `${base}/silahini-sec`;

  return (
    <header className="relative border-b border-[#292929] bg-[#0A0A0A] print:hidden">
      <div className={`mx-auto flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:gap-6 lg:px-8 ${STORE_CONTENT_WIDTH}`}>
        <div className="flex min-w-0 items-center gap-2 lg:gap-6">
          <div className="lg:hidden">
            <StoreMobileMenu storeSlug={storeSlug} categories={categories} isLoggedIn={isLoggedIn} welcomeDiscountPercent={welcomeDiscountPercent} />
          </div>
          <Link href={storeHref(storeSlug)} className="flex shrink-0 items-center">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- store-provided public Storage URL, arbitrary per tenant; not worth a next.config.ts remotePatterns entry for a small header logo.
              <img src={logoUrl} alt={storeName} className="h-7 w-auto max-w-[120px] object-contain sm:h-8" />
            ) : (
              <span className={`${storefrontDisplayClasses} text-sm font-bold text-[#F5F5F5] hover:text-(--store-accent-text)`}>{storeName}</span>
            )}
          </Link>

          {/* Masaüstü kategori menüsü */}
          <nav aria-label="Kategoriler" className="hidden min-w-0 items-center gap-5 lg:flex">
            {categories.map((category, index) => {
              const href = `${base}/kategori/${category.slug}`;
              return (
                <Link
                  key={category.id}
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={`${storefrontDisplayClasses} ${index < LG_VISIBLE_CATEGORIES ? "flex" : "hidden xl:flex"} whitespace-nowrap text-[12px] font-semibold transition-colors ${
                    isActive(href) ? "text-[#F5F5F5]" : "text-[#A3A3A3] hover:text-[#F5F5F5]"
                  }`}
                >
                  {category.name}
                </Link>
              );
            })}
            {categories.length > LG_VISIBLE_CATEGORIES ? (
              <Link
                href={`${base}/kategoriler`}
                className={`${storefrontDisplayClasses} whitespace-nowrap text-[12px] font-semibold text-[#A3A3A3] hover:text-[#F5F5F5] xl:hidden`}
              >
                Tümü
              </Link>
            ) : null}
            <Link
              href={silahiniSecHref}
              aria-current={isActive(silahiniSecHref) ? "page" : undefined}
              className={`${storefrontDisplayClasses} inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] border-(--store-accent-text) px-3.5 py-1.5 text-[12px] font-semibold text-(--store-accent-text) transition-colors hover:bg-(--store-accent) hover:text-(--store-accent-ink)`}
            >
              <Crosshair size={14} aria-hidden="true" />
              Silahını Seç
            </Link>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpenOn(searchOpen ? null : pathname)}
            aria-label={searchOpen ? "Aramayı kapat" : "Ürün ara"}
            aria-expanded={searchOpen}
            aria-controls="store-search-panel"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#F5F5F5] transition-colors hover:text-(--store-accent-text)"
          >
            {searchOpen ? <X size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
          </button>
          {isLoggedIn ? (
            <Link
              href={`${base}/hesap`}
              aria-label="Hesabım"
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-sm text-[#F5F5F5] transition-colors hover:text-(--store-accent-text)"
            >
              <User size={17} aria-hidden="true" />
              <span className="hidden lg:inline">Hesabım</span>
            </Link>
          ) : (
            <>
              {/* Mobil: yalnız kişi ikonu (giriş); üye ol bağlantısı menü çekmecesinde. */}
              <Link
                href={`${base}/hesap/giris`}
                aria-label="Giriş Yap"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#F5F5F5] transition-colors hover:text-(--store-accent-text) lg:hidden"
              >
                <User size={18} aria-hidden="true" />
              </Link>
              <Link
                href={`${base}/hesap/giris`}
                className="hidden items-center gap-1.5 rounded-full px-2 py-1.5 text-sm text-[#F5F5F5] transition-colors hover:text-(--store-accent-text) lg:inline-flex"
              >
                <User size={17} aria-hidden="true" />
                Giriş Yap
              </Link>
              <Link
                href={`${base}/hesap/kayit`}
                className="hidden flex-col items-center justify-center rounded-full bg-(--store-accent) px-4 py-1 text-(--store-accent-ink) transition-colors hover:bg-(--store-accent-hover) lg:inline-flex"
              >
                <span className={`${storefrontDisplayClasses} text-[13px] font-semibold leading-tight`}>Üye Ol</span>
                {welcomeDiscountPercent > 0 ? (
                  <span className={`${storefrontMonoClasses} text-[10px] leading-tight opacity-90`}>
                    İlk siparişe %{welcomeDiscountPercent.toLocaleString("tr-TR")}
                  </span>
                ) : null}
              </Link>
            </>
          )}
          <Link
            href={`${base}/sepet`}
            className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#3A3A3A] bg-[#171717] px-3 py-1.5 text-sm text-[#F5F5F5] transition-colors hover:border-(--store-accent-text)"
          >
            <ShoppingCart size={16} aria-hidden="true" />
            Sepetim {itemCount > 0 ? <span className={storefrontMonoClasses}>({itemCount})</span> : ""}
          </Link>
        </div>
      </div>

      {searchOpen ? (
        <div id="store-search-panel" className="absolute inset-x-0 top-full z-40 border-b border-[#292929] bg-[#0A0A0A]/95 backdrop-blur">
          <form action={`${base}/ara`} method="get" role="search" className={`mx-auto flex w-full gap-2 px-4 py-4 sm:px-6 lg:px-8 ${STORE_CONTENT_WIDTH}`}>
            <label htmlFor="store-search-input" className="sr-only">
              Ürün, model ya da stok kodu ara
            </label>
            <input
              ref={searchInputRef}
              id="store-search-input"
              type="search"
              name="q"
              required
              minLength={2}
              maxLength={80}
              placeholder="Ürün, model ya da stok kodu ara (ör. TP9)"
              className="h-11 min-w-0 flex-1 rounded-full border-[1.5px] border-[#3A3A3A] bg-[#171717] px-4 text-sm text-[#F5F5F5] placeholder:text-[#6B6B6B] focus:border-(--store-accent-text) focus:outline-none"
            />
            <button
              type="submit"
              className={`${storefrontDisplayClasses} inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-(--store-accent) px-5 text-sm font-semibold text-(--store-accent-ink) transition-colors hover:bg-(--store-accent-hover)`}
            >
              <Search size={16} aria-hidden="true" />
              Ara
            </button>
          </form>
        </div>
      ) : null}
    </header>
  );
}
