"use client";

import Link from "next/link";
import { useCallback, useId, useRef, useState } from "react";
import { useDismiss } from "./use-dismiss";

/** E-postadan baş harf(ler): "ad.soyad@…" → "AS", "ad@…" → "A". */
function initialsOf(email: string | null): string {
  const local = (email ?? "").split("@")[0] ?? "";
  const parts = local.split(/[._\-+]+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : local.slice(0, 1);
  return letters ? letters.toLocaleUpperCase("tr-TR") : "?";
}

/**
 * Üst çubuğun sağındaki kullanıcı menüsü: e-posta, rol, hesap ayarları ve çıkış.
 * Çıkış, sunucu işlemine bağlı bir formdur (`signOutAction` prop olarak gelir).
 */
export function UserMenu({ userEmail, isAdmin, signOutAction }: { userEmail: string | null; isAdmin: boolean; signOutAction: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, rootRef, close);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label="Kullanıcı menüsü"
        onClick={() => setOpen((value) => !value)}
        className="admin-focus flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-sm font-semibold text-white hover:bg-white/25"
      >
        {initialsOf(userEmail)}
      </button>

      {open ? (
        <div id={menuId} role="menu" className="absolute top-full right-0 z-50 mt-2 w-64 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2 text-[var(--admin-text)] shadow-lg">
          <div className="border-b border-[var(--admin-border)] px-2 pt-1 pb-2">
            <p className="truncate text-sm font-medium" title={userEmail ?? undefined}>
              {userEmail ?? "Oturum açık"}
            </p>
            <p className="text-xs text-[var(--admin-muted)]">{isAdmin ? "Admin" : "Mağaza kullanıcısı"}</p>
          </div>
          <Link href="/dashboard/settings" role="menuitem" onClick={close} className="admin-focus mt-1 flex min-h-10 items-center rounded-lg px-2 text-sm hover:bg-[var(--admin-border-soft)]">
            Hesap ve güvenlik
          </Link>
          <form action={signOutAction}>
            <button type="submit" role="menuitem" className="admin-focus flex min-h-10 w-full items-center rounded-lg px-2 text-left text-sm hover:bg-[var(--admin-border-soft)]">
              Çıkış yap
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
