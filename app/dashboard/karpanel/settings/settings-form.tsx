"use client";

import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/lib/utils/input-classes";
import { updateSettingsAction } from "../actions";
import { initialSimpleFormState } from "../form-state";

interface SettingsFormProps {
  abonelik: Record<string, number>;
  paketler: { adet: number; fiyat_try: number }[];
  kurallar: Record<string, number>;
}

/** [panel] KârPanel ayar formu — abonelik, kredi paketleri (en çok 6), kredi kuralları. */
export function SettingsForm({ abonelik, paketler, kurallar }: SettingsFormProps) {
  const [state, formAction, pending] = useActionState(updateSettingsAction, initialSimpleFormState);
  const [packCount, setPackCount] = useState(Math.max(paketler.length, 1));
  const formId = useId();

  const field = (label: string, name: string, defaultValue: number | undefined, step = "1") => (
    <div>
      <label htmlFor={`${formId}-${name}`} className="mb-1.5 block text-sm font-medium">{label}</label>
      <input id={`${formId}-${name}`} name={name} type="number" min={0} step={step} defaultValue={defaultValue ?? 0} required className={inputClasses} />
    </div>
  );

  return (
    <form action={formAction} className="space-y-6">
      <fieldset>
        <legend className="text-sm font-semibold">Abonelik</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {field("Aylık fiyat (₺)", "abonelikAylik", abonelik.aylik_try, "0.01")}
          {field("Lansman fiyatı (₺)", "abonelikLansman", abonelik.lansman_try, "0.01")}
          {field("Lansman süresi (ay)", "lansmanAy", abonelik.lansman_ay)}
          {field("Lansman kontenjanı (kişi)", "lansmanKisi", abonelik.lansman_kisi)}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">Kredi paketleri</legend>
        <div className="mt-3 space-y-3">
          {Array.from({ length: packCount }, (_, index) => (
            <div key={index} className="grid grid-cols-2 gap-3">
              <input aria-label={`Paket ${index + 1} adet`} name={`paket-${index}-adet`} type="number" min={1} defaultValue={paketler[index]?.adet ?? ""} placeholder="Adet" className={inputClasses} required={index === 0} />
              <input aria-label={`Paket ${index + 1} fiyat`} name={`paket-${index}-fiyat`} type="number" min={0} step="0.01" defaultValue={paketler[index]?.fiyat_try ?? ""} placeholder="Fiyat (₺)" className={inputClasses} required={index === 0} />
            </div>
          ))}
        </div>
        {packCount < 6 ? (
          <button type="button" onClick={() => setPackCount((count) => count + 1)} className="mt-2 text-xs font-medium text-foreground/60 underline-offset-2 hover:underline">
            + paket satırı ekle
          </button>
        ) : null}
        <p className="mt-1 text-xs text-foreground/50">Adedi boş bırakılan satır kaydedilmez.</p>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">Kredi kuralları</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {field("Geçerlilik (ay)", "gecerlilikAy", kurallar.gecerlilik_ay)}
          {field("Günlük derin analiz", "gunlukDerin", kurallar.gunluk_derin)}
          {field("Aylık dahil Lite", "aylikLite", kurallar.aylik_lite)}
          {field("Cache süresi (gün)", "cacheGun", kurallar.cache_gun)}
        </div>
      </fieldset>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Ayarları kaydet"}</Button>
        {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
        {state.success ? <p className="text-sm text-emerald-700">{state.success}</p> : null}
      </div>
    </form>
  );
}
