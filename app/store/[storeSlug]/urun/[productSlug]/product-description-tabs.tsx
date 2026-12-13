"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { storefrontDisplayClasses } from "@/lib/utils/storefront-typography";

/**
 * Vitrin V1 — galeri + satın alma bloğunun altında tam genişlik, sekmeli
 * açıklama alanı (Açıklama | Teknik Bilgi | Kargo ve İade). İçerikler
 * sunucuda render edilip ReactNode olarak gelir; içeriği olmayan sekme
 * çağıran tarafta listeye hiç eklenmez. Kısa açıklamalı üründe önceki iki
 * kolonlu ızgaranın bıraktığı büyük boşluk böylece oluşmaz.
 *
 * Erişilebilirlik: WAI-ARIA tabs deseni (role=tablist/tab/tabpanel, ok
 * tuşlarıyla gezinme). Panellerin hepsi DOM'da (yalnız görünürlük değişir) —
 * açıklama metni arama motorları için sayfada kalır.
 */
export function ProductDescriptionTabs({ tabs }: { tabs: Array<{ id: string; label: string; content: ReactNode }> }) {
  const baseId = useId();
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  if (tabs.length === 0) return null;

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setActive(tabs[next].id);
    document.getElementById(`${baseId}-tab-${tabs[next].id}`)?.focus();
  }

  return (
    <section className="mt-14 rounded-[14px] border border-[#292929] bg-[#111111]">
      <div role="tablist" aria-label="Ürün bilgileri" className="flex gap-1 overflow-x-auto overflow-y-hidden px-2 shadow-[inset_0_-1px_0_#292929] [scrollbar-width:none] sm:px-4">
        {tabs.map((tab, index) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              id={`${baseId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={`${storefrontDisplayClasses} shrink-0 border-b-2 px-3 py-3.5 text-sm font-semibold transition-colors sm:px-4 ${
                selected ? "border-(--store-accent-text) text-[#F5F5F5]" : "border-transparent text-[#A3A3A3] hover:text-[#F5F5F5]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`${baseId}-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== active}
          className="p-5 sm:p-7"
        >
          {tab.content}
        </div>
      ))}
    </section>
  );
}
