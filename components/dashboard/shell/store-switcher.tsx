"use client";

import Link from "next/link";
import { useCallback, useId, useRef, useState } from "react";
import { Check, ChevronDown, LayoutDashboard, Plus } from "lucide-react";
import { NEUTRAL_STORE_COLOR, type ShellData } from "./switcher-model";
import { useDismiss } from "./use-dismiss";
import { useShell } from "./use-shell";

/** Arama kutusu bu sayıdan az satırda gösterilmez. */
const SEARCH_MIN_ENTRIES = 5;

/**
 * Üst çubuktaki müşteri/mağaza değiştirici. Satırlar sunucuda kullanıcının
 * üyelikleriyle süzülmüş listeden gelir; "şu anki" satır adresten seçilir.
 * Tek satırı olan mağaza kullanıcısında açılır liste yoktur, yalnız ad yazar.
 */
export function StoreSwitcher({ data }: { data: ShellData }) {
  const { entries, current, scope } = useShell(data);
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const close = useCallback(() => {
    setOpen(false);
    setTerm("");
  }, []);
  useDismiss(open, rootRef, close);

  const label = current?.label ?? (scope ? "Mağaza" : "MB Digital Boost");
  const sublabel = current?.sublabel ?? null;
  const color = current?.color ?? NEUTRAL_STORE_COLOR;
  const swatch = <span aria-hidden="true" className="h-7 w-7 shrink-0 rounded-md border border-white/15" style={{ backgroundColor: color }} />;
  const text = (
    <span className="flex min-w-0 flex-col text-left leading-tight">
      <span className="truncate text-sm font-semibold text-white">{label}</span>
      {sublabel ? <span className="hidden truncate text-[11px] text-[#b4b7bd] sm:block">{sublabel}</span> : null}
    </span>
  );

  // Değiştirecek başka bir yer yoksa (tek mağazalı mağaza kullanıcısı) düğme değil, yalnız etiket.
  const switchable = data.isAdmin || entries.length > 1;
  if (!switchable) {
    // Mağaza dışındaki bir ekrandaysa (ör. hesap ayarları) tek mağazasına dönüş bağlantısı olur.
    const only = !current && entries.length === 1 ? entries[0] : null;
    if (only) {
      return (
        <Link href={only.href} className="admin-focus flex min-h-10 min-w-0 items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-white/10" aria-label={`${only.label} mağazasına dön`}>
          <span aria-hidden="true" className="h-7 w-7 shrink-0 rounded-md border border-white/15" style={{ backgroundColor: only.color }} />
          <span className="flex min-w-0 flex-col text-left leading-tight">
            <span className="truncate text-sm font-semibold text-white">{only.label}</span>
            <span className="hidden truncate text-[11px] text-[#b4b7bd] sm:block">{only.sublabel}</span>
          </span>
        </Link>
      );
    }
    return (
      <div className="flex min-h-10 min-w-0 items-center gap-2.5 px-1" aria-label="Çalışılan mağaza">
        {swatch}
        {text}
      </div>
    );
  }

  const needle = term.trim().toLocaleLowerCase("tr-TR");
  const visible = needle ? entries.filter((entry) => `${entry.label} ${entry.sublabel}`.toLocaleLowerCase("tr-TR").includes(needle)) : entries;

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close() : setOpen(true))}
        className="admin-focus flex min-h-10 max-w-full min-w-0 items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-white/10"
      >
        {swatch}
        {text}
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-[#b4b7bd]" />
      </button>

      {open ? (
        <div className="absolute top-full left-0 z-50 mt-2 w-[min(320px,calc(100vw-24px))] rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2 text-[var(--admin-text)] shadow-lg">
          {entries.length >= SEARCH_MIN_ENTRIES ? (
            <input
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Mağaza ya da site ara…"
              aria-label="Mağaza ya da site ara"
              autoFocus
              className="admin-focus mb-2 h-10 w-full rounded-lg border border-[var(--admin-border)] bg-white px-3 text-sm"
            />
          ) : null}

          <ul id={listId} role="listbox" aria-label="Mağazalar ve siteler" className="max-h-[50vh] overflow-y-auto">
            {visible.map((entry) => {
              const selected = entry.key === current?.key;
              return (
                <li key={entry.key} role="option" aria-selected={selected}>
                  <Link href={entry.href} onClick={close} className="admin-focus flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-[var(--admin-border-soft)]">
                    <span aria-hidden="true" className="h-7 w-7 shrink-0 rounded-md border border-black/10" style={{ backgroundColor: entry.color }} />
                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                      <span className="truncate text-sm font-medium">{entry.label}</span>
                      <span className="truncate text-xs text-[var(--admin-muted)]">{entry.sublabel}</span>
                    </span>
                    {selected ? <Check aria-hidden="true" className="h-4 w-4 shrink-0" /> : null}
                  </Link>
                </li>
              );
            })}
            {visible.length === 0 ? <li className="px-2 py-3 text-sm text-[var(--admin-muted)]">{entries.length === 0 ? "Listelenecek mağaza ya da site yok." : "Eşleşen sonuç yok."}</li> : null}
          </ul>

          {data.isAdmin ? (
            <div className="mt-2 flex flex-col gap-0.5 border-t border-[var(--admin-border)] pt-2">
              <Link href="/dashboard/customers/new" onClick={close} className="admin-focus flex min-h-10 items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-[var(--admin-border-soft)]">
                <Plus aria-hidden="true" className="h-4 w-4" />
                Yeni müşteri ekle
              </Link>
              <Link href="/dashboard" onClick={close} className="admin-focus flex min-h-10 items-center gap-2.5 rounded-lg px-2 text-sm hover:bg-[var(--admin-border-soft)]">
                <LayoutDashboard aria-hidden="true" className="h-4 w-4" />
                Ajans görünümü
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
