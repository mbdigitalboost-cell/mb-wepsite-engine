"use client";

import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/lib/utils/input-classes";
import { addCreditAction } from "../actions";
import { initialSimpleFormState } from "../form-state";

interface CreditFormProps {
  tenantId: string;
  packages: { adet: number; fiyat_try: number }[];
}

/** [panel] Kârdayım kredi yükleme formu — paketli ya da elle (ters kayıt dahil). */
export function CreditForm({ tenantId, packages }: CreditFormProps) {
  const [state, formAction, pending] = useActionState(addCreditAction, initialSimpleFormState);
  const [mode, setMode] = useState<"package" | "custom">("package");
  const formId = useId();
  const tl = new Intl.NumberFormat("tr-TR");

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="tenantId" value={tenantId} />
      <input type="hidden" name="mode" value={mode} />
      <div className="flex gap-2">
        <button type="button" onClick={() => setMode("package")} className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${mode === "package" ? "border-foreground bg-foreground text-background" : "border-black/10"}`}>Paket</button>
        <button type="button" onClick={() => setMode("custom")} className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${mode === "custom" ? "border-foreground bg-foreground text-background" : "border-black/10"}`}>Elle / düzeltme</button>
      </div>

      {mode === "package" ? (
        <div>
          <label htmlFor={`${formId}-package`} className="mb-1.5 block text-sm font-medium">Kredi paketi</label>
          <select id={`${formId}-package`} name="packageIndex" className={inputClasses}>
            {packages.map((pack, index) => (
              <option key={index} value={index}>
                {pack.adet} kredi — {tl.format(pack.fiyat_try)} ₺
              </option>
            ))}
          </select>
          {packages.length === 0 ? <p className="mt-1 text-xs text-red-600">Ayarlar&apos;da kredi paketi tanımlı değil.</p> : null}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${formId}-delta`} className="mb-1.5 block text-sm font-medium">Kredi adedi (+/−)</label>
            <input id={`${formId}-delta`} name="delta" type="number" step={1} className={inputClasses} placeholder="örn. 3 ya da -1" />
          </div>
          <div>
            <label htmlFor={`${formId}-price`} className="mb-1.5 block text-sm font-medium">Tutar (₺, isteğe bağlı)</label>
            <input id={`${formId}-price`} name="priceTry" type="number" min={0} step="0.01" className={inputClasses} />
          </div>
        </div>
      )}

      <div>
        <label htmlFor={`${formId}-reason`} className="mb-1.5 block text-sm font-medium">Sebep</label>
        <input id={`${formId}-reason`} name="reason" type="text" required maxLength={300} className={inputClasses} placeholder="örn. IBAN ödemesi geldi / yanlış yükleme düzeltmesi" />
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "İşleniyor…" : "Krediyi işle"}</Button>
        {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
        {state.success ? <p className="text-sm text-emerald-700">{state.success}</p> : null}
      </div>
    </form>
  );
}
