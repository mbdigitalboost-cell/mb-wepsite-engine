"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { isSubActive, type NavItem } from "./nav-model";
import { NavIcon } from "./nav-icons";
import type { ShellData } from "./switcher-model";
import { useShell } from "./use-shell";

/**
 * Sol menü (masaüstünde sabit, mobilde çekmecenin içinde). Kapsam adresten
 * belirlenir: mağaza ekranındaysa mağaza menüsü, değilse ajans menüsü.
 *
 * Menü yalnız GÖRÜNÜŞTÜR: buradaki bir link yetki vermez; her hedef sayfa
 * kendi `require*` kontrolünü ayrıca yapar.
 */
export function SideNav({ data, onNavigate, idPrefix = "nav" }: { data: ShellData; onNavigate?: () => void; idPrefix?: string }) {
  const { scope, nav, activeKey, pendingCount, pathname } = useShell(data);
  const search = useSearchParams().toString();
  const main = nav.filter((item) => item.placement === "main");
  const bottom = nav.filter((item) => item.placement === "bottom");

  const renderItem = (item: NavItem) => {
    const active = item.key === activeKey;
    const badge = item.badge === "pendingOrders" && pendingCount > 0 ? pendingCount : null;
    // Alt öğelerden biri seçiliyken "bulunduğunuz sayfa" o alt öğedir; ana öğe yalnız bölüm olarak vurgulanır.
    const hasActiveSub = active && item.subs.some((sub) => isSubActive(sub, pathname, search));
    return (
      <li key={item.key}>
        <Link
          href={item.href}
          onClick={onNavigate}
          aria-current={active && !hasActiveSub ? "page" : undefined}
          className={`admin-focus flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
            active ? "bg-[var(--admin-surface)] font-semibold text-[var(--admin-text)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]" : "font-medium text-[#374151] hover:bg-black/5"
          }`}
        >
          <NavIcon name={item.icon} />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {badge !== null ? (
            <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-xs font-semibold text-[#92400e]" aria-label={`${badge} bekleyen sipariş`}>
              {badge}
            </span>
          ) : null}
        </Link>
        {active && item.subs.length > 0 ? (
          <ul className="mt-0.5 mb-1 flex flex-col gap-0.5" aria-label={`${item.label} alt menüsü`}>
            {item.subs.map((sub) => {
              const subActive = isSubActive(sub, pathname, search);
              return (
                <li key={`${idPrefix}-${sub.href}`}>
                  <Link
                    href={sub.href}
                    onClick={onNavigate}
                    aria-current={subActive ? "page" : undefined}
                    className={`admin-focus flex min-h-10 items-center rounded-lg py-2 pr-3 pl-[42px] text-[13px] transition-colors ${
                      subActive ? "font-semibold text-[var(--admin-text)]" : "text-[#4b5563] hover:bg-black/5"
                    }`}
                  >
                    {sub.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </li>
    );
  };

  return (
    <nav aria-label={scope ? "Mağaza menüsü" : "Panel menüsü"} className="flex h-full flex-col gap-1 p-3">
      <ul className="flex flex-col gap-0.5">{main.map(renderItem)}</ul>
      {bottom.length > 0 ? <ul className="mt-auto flex flex-col gap-0.5 border-t border-black/10 pt-3">{bottom.map(renderItem)}</ul> : null}
    </nav>
  );
}
