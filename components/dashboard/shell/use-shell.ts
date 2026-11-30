"use client";

import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { buildAgencyNav, buildKarpanelNav, buildStoreNav, findActiveKey, isKarpanelPath, parseStoreScope, type NavItem, type StoreScope } from "./nav-model";
import { buildSwitcherEntries, findCurrentEntry, type ShellData, type SwitcherEntry } from "./switcher-model";

export interface ShellView {
  pathname: string;
  /** Mağaza ekranındaysa kapsam; ajans/CMS ekranlarında null. */
  scope: StoreScope | null;
  entries: SwitcherEntry[];
  /** Adrese göre şu anki satır; listede yoksa null (kabuk nötr etiketle çizer). */
  current: SwitcherEntry | null;
  nav: NavItem[];
  activeKey: string | null;
  /** Şu anki mağazanın bekleyen sipariş sayısı; mağaza dışında 0. */
  pendingCount: number;
}

/**
 * Kabuğun bütün istemci parçalarının ortak bakışı. "Hangi mağazadayım"
 * ADRESTEN çıkarılır (kök layout gezinmede yeniden çalışmaz); kararların
 * hepsi saf modellerdedir (nav-model, switcher-model).
 */
export function useShell(data: ShellData): ShellView {
  const pathname = usePathname();
  return useMemo(() => {
    const scope = parseStoreScope(pathname);
    const entries = buildSwitcherEntries(data, { allowedCustomerIds: data.allowedCustomerIds, currentStoreId: scope?.storeId ?? null });
    const current = findCurrentEntry(entries, pathname);
    // Faz 2b güncellemesi: KârPanel içindeyken kendi menüsü (mağaza deseni), ajans menüsü değil.
    const nav = scope ? buildStoreNav(scope.base) : isKarpanelPath(pathname) ? buildKarpanelNav() : buildAgencyNav(data.isAdmin);
    return {
      pathname,
      scope,
      entries,
      current,
      nav,
      activeKey: findActiveKey(nav, pathname),
      pendingCount: scope && current?.kind === "store" ? current.pendingCount : 0,
    };
  }, [data, pathname]);
}
