"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Menu, X } from "lucide-react";
import { SideNav } from "./side-nav";
import type { ShellData } from "./switcher-model";

/**
 * Mobil (<768px) menü: üst çubuktaki düğme sol menüyü bir çekmecede açar
 * (eski yatay kaydırmalı şeridin yerine). Çekmece adres değişince ve
 * Escape'te kapanır; açılınca odağı ilk linke alır, kapanınca düğmeye
 * geri verir. Arka plana tıklamak da kapatır.
 */
export function MobileDrawer({ data }: { data: ShellData }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  // Çekmece, açıldığı adrese bağlıdır: adres (ya da filtre parametresi) değişince
  // gezinme tamamlanmış demektir ve çekmece kendiliğinden kapalı sayılır.
  const locationKey = `${pathname}?${search}`;
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt === locationKey;
  const setOpen = (value: boolean) => setOpenedAt(value ? locationKey : null);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const button = buttonRef.current;
    panelRef.current?.querySelector<HTMLElement>("a[href]")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenedAt(null);
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      button?.focus();
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Menüyü aç"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="admin-focus flex h-10 w-10 items-center justify-center rounded-lg text-white hover:bg-white/10"
      >
        <Menu aria-hidden="true" className="h-5 w-5" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menü">
          <button type="button" aria-label="Menüyü kapat" tabIndex={-1} onClick={() => setOpen(false)} className="absolute inset-0 h-full w-full cursor-default bg-black/40" />
          <div ref={panelRef} className="admin-drawer-panel relative flex h-full w-[min(280px,85vw)] flex-col overflow-y-auto bg-[var(--admin-nav)] shadow-xl">
            <div className="flex items-center justify-between px-3 pt-3">
              <span className="px-3 text-xs font-semibold tracking-wide text-[var(--admin-muted)] uppercase">Menü</span>
              <button
                type="button"
                aria-label="Menüyü kapat"
                onClick={() => setOpen(false)}
                className="admin-focus flex h-10 w-10 items-center justify-center rounded-lg text-[var(--admin-text)] hover:bg-black/5"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <SideNav data={data} idPrefix="drawer" onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
