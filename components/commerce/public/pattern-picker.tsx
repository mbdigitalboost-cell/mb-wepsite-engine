"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Maximize2, X } from "lucide-react";
import { PATTERN_PRINT_NOTE, type StorePattern } from "@/lib/commerce/patterns";
import { PERSONALIZED_NO_WITHDRAWAL_NOTE } from "@/lib/commerce/returns/eligibility";
import { storefrontMonoClasses } from "@/lib/utils/storefront-typography";

/**
 * Özel desen seçici (migration 0081). Ürün sayfasında, `requires_pattern`
 * olan bir seçenek değeri seçilince seçeneklerin altında açılır.
 *
 * - Kare küçük görseller: masaüstünde 5, mobilde 3 sütun; altında ad.
 *   Seçili desen mağaza vurgu rengi (logo kırmızısı) çerçeveyle işaretlenir.
 * - Erişilebilirlik: kutu `radiogroup`, her kare `radio`. Tek sekme durağı
 *   (seçili ya da ilk kare); ok tuşları ve Home/End seçimi değiştirir.
 * - Büyütme düğmesi radyonun KARDEŞİdir (iç içe etkileşimli öğe yok); büyük
 *   görsel yerel <dialog>'da açılır: ESC, dışarı tıklama ya da X kapatır.
 * - Görseller düz <img>: desen yolu sitenin kendi statik dosyası ya da
 *   depolama adresi olabilir; next.config görsel izni gerektirmesin.
 */
export function PatternPicker({
  patterns,
  selectedId,
  onSelect,
}: {
  patterns: StorePattern[];
  selectedId: string | null;
  onSelect: (patternId: string) => void;
}) {
  const [zoomed, setZoomed] = useState<StorePattern | null>(null);
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selected = patterns.find((p) => p.id === selectedId) ?? null;
  const focusIndex = Math.max(0, patterns.findIndex((p) => p.id === selectedId));

  function moveTo(index: number) {
    const count = patterns.length;
    if (count === 0) return;
    const next = (index + count) % count;
    onSelect(patterns[next].id);
    radioRefs.current[next]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys: Record<string, number> = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: patterns.length - 1 };
    if (event.key in keys) {
      event.preventDefault();
      moveTo(keys[event.key]);
    }
  }

  return (
    <div data-pattern-picker className="mt-4 rounded-[14px] border border-[#292929] bg-[#121212] p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p id="pattern-picker-label" className={`${storefrontMonoClasses} text-xs font-semibold uppercase tracking-wider text-[#A3A3A3]`}>
          Desen seçin
        </p>
        <p className="text-xs text-[#A3A3A3]" aria-live="polite">
          Seçilen desen: <span className="font-medium text-[#F5F5F5]">{selected ? selected.name : "—"}</span>
        </p>
      </div>

      {patterns.length === 0 ? (
        <p className="mt-3 text-sm text-red-400">Şu an seçilebilecek desen yok; lütfen mağazayla iletişime geçin.</p>
      ) : (
        <ul role="radiogroup" aria-labelledby="pattern-picker-label" className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {patterns.map((pattern, index) => {
            const isSelected = pattern.id === selectedId;
            return (
              <li key={pattern.id} className="relative">
                <button
                  ref={(el) => {
                    radioRefs.current[index] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={index === focusIndex ? 0 : -1}
                  onClick={() => onSelect(pattern.id)}
                  onKeyDown={(event) => onKeyDown(event, index)}
                  data-pattern-id={pattern.id}
                  className="group block w-full text-left focus-visible:outline-none"
                >
                  <span
                    className={`relative block aspect-square overflow-hidden rounded-[10px] border-2 bg-[#171717] transition-colors group-focus-visible:ring-2 group-focus-visible:ring-white ${
                      isSelected ? "border-(--store-accent)" : "border-[#292929] group-hover:border-[#6B6B6B]"
                    }`}
                    style={isSelected ? { boxShadow: "0 0 0 3px var(--store-accent-soft)" } : undefined}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- desen yolu statik dosya ya da depolama adresi olabilir. */}
                    <img src={pattern.thumbUrl ?? pattern.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  </span>
                  <span className={`mt-1.5 block text-center text-[11px] leading-tight sm:text-xs ${isSelected ? "font-semibold text-[#F5F5F5]" : "text-[#A3A3A3]"}`}>
                    {pattern.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setZoomed(pattern)}
                  aria-label={`${pattern.name} desenini büyüt`}
                  data-pattern-zoom
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white ring-1 ring-white/25 transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Maximize2 size={13} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 text-xs text-[#A3A3A3]">{PATTERN_PRINT_NOTE}</p>
      <p data-personalized-note className="mt-1 text-xs text-[#A3A3A3]">{PERSONALIZED_NO_WITHDRAWAL_NOTE}</p>

      <PatternZoomDialog pattern={zoomed} onClose={() => setZoomed(null)} />
    </div>
  );
}

function PatternZoomDialog({ pattern, onClose }: { pattern: StorePattern | null; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const open = pattern !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      closeRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={pattern ? `${pattern.name} — büyük görsel` : "Desen"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none items-center justify-center bg-transparent p-0 backdrop:bg-black/85 open:flex"
    >
      {pattern ? (
        <>
          <figure data-pattern-zoom-frame className="m-0 flex max-h-[92dvh] w-[min(92vw,80dvh)] flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- desen yolu statik dosya ya da depolama adresi olabilir. */}
            <img src={pattern.imageUrl} alt={`${pattern.name} deseni`} className="aspect-square w-full rounded-xl object-cover" />
            <figcaption className="mt-3 text-sm font-semibold text-white">{pattern.name}</figcaption>
          </figure>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Büyük görseli kapat"
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/25 transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </>
      ) : null}
    </dialog>
  );
}
