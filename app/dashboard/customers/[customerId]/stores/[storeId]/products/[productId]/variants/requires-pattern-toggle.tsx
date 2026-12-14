"use client";

import { useRef } from "react";

/**
 * Migration 0081 — seçenek değerinin yanındaki "Desen seçimi iste" kutusu.
 * İşaretlenince form hemen gönderilir (sunucu eylemi değeri günceller).
 */
export function RequiresPatternToggle({
  valueLabel,
  checked,
  action,
}: {
  valueLabel: string;
  checked: boolean;
  action: (formData: FormData) => Promise<void>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={action} className="inline-flex">
      <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-foreground/60" title={`${valueLabel}: desen seçimi iste`}>
        <input
          type="checkbox"
          name="requiresPattern"
          defaultChecked={checked}
          onChange={() => formRef.current?.requestSubmit()}
          aria-label={`${valueLabel}: desen seçimi iste`}
          className="h-3.5 w-3.5"
        />
        Desen seçimi iste
      </label>
    </form>
  );
}
