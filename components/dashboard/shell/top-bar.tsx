"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Search } from "lucide-react";
import { topBarSearchHref } from "../orders/orders-filters";
import { MobileDrawer } from "./mobile-drawer";
import { StoreSwitcher } from "./store-switcher";
import type { ShellData } from "./switcher-model";
import { UserMenu } from "./user-menu";
import { useShell } from "./use-shell";

/**
 * Üst çubuk (60px, koyu): mobil menü düğmesi, müşteri/mağaza değiştirici,
 * ürün araması, "Mağazayı gör" ve kullanıcı menüsü.
 *
 * Arama yalnız mağaza ekranlarında görünür: sipariş numarası olabilecek bir
 * terim Siparişler'e, diğer her şey Ürünler'e gider (topBarSearchHref). "Mağazayı gör" yalnız
 * mağazanın yayın sitesi varsa çıkar; adres veriden gelir.
 */
export function TopBar({ data, signOutAction }: { data: ShellData; signOutAction: () => Promise<void> }) {
  const { scope, current } = useShell(data);
  const router = useRouter();
  const siteUrl = current?.kind === "store" ? current.siteUrl : null;

  return (
    <header className="admin-topbar sticky top-0 z-40 flex h-[var(--admin-topbar-height)] shrink-0 items-center gap-2 bg-[var(--admin-topbar)] px-3 text-white md:gap-4 md:px-4">
      <Suspense fallback={null}>
        <MobileDrawer data={data} />
      </Suspense>

      <div className="flex min-w-0 shrink items-center md:w-[calc(var(--admin-nav-width)-16px)] md:shrink-0">
        <StoreSwitcher data={data} />
      </div>

      <div className="flex min-w-0 flex-1 justify-center">
        {scope ? (
          <form
            role="search"
            className="relative hidden w-full max-w-md sm:block"
            onSubmit={(event) => {
              event.preventDefault();
              const term = String(new FormData(event.currentTarget).get("q") ?? "").trim();
              router.push(topBarSearchHref(scope.base, term));
            }}
          >
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#9ca3af]" />
            <input
              type="search"
              name="q"
              placeholder="Sipariş no veya ürün ara…"
              aria-label="Sipariş no veya ürün ara"
              autoComplete="off"
              className="admin-focus h-10 w-full rounded-lg border border-white/10 bg-white/10 pr-3 pl-9 text-sm text-white placeholder:text-[#b4b7bd] focus:bg-white/15"
            />
          </form>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-1 md:gap-2">
        {scope ? (
          // Dar ekranda arama kutusu sığmaz: ikon, kendi arama kutusu olan ürün listesine götürür.
          <Link href={`${scope.base}/products`} aria-label="Ürün ara" className="admin-focus flex h-10 w-10 items-center justify-center rounded-lg text-[#e5e7eb] hover:bg-white/10 sm:hidden">
            <Search aria-hidden="true" className="h-5 w-5" />
          </Link>
        ) : null}
        {siteUrl ? (
          <a
            href={siteUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Mağazayı gör (yeni sekmede açılır)"
            className="admin-focus flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg px-2 text-sm text-[#e5e7eb] hover:bg-white/10 md:px-3"
          >
            <span className="hidden md:inline">Mağazayı gör</span>
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
          </a>
        ) : null}
        <UserMenu userEmail={data.userEmail} isAdmin={data.isAdmin} signOutAction={signOutAction} />
      </div>
    </header>
  );
}
