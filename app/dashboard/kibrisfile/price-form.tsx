"use client";

import { useActionState } from "react";
import { savePricesAction, type ActionState } from "./actions";

export interface PriceFormRow {
  slug: string;
  name: string;
  price: string;
  minimum: string;
  active: boolean;
}

/** [panel] Kıbrıs File m² fiyat tablosu (USD). */
export function PriceForm({ rows, spreadPct, note }: { rows: PriceFormRow[]; spreadPct: string; note: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(savePricesAction, {});
  return (
    <form action={action} className="mt-4 space-y-5">
      <div className="overflow-x-auto rounded-lg border border-black/10">
        <table className="w-full text-sm">
          <thead className="bg-black/[0.03] text-left text-xs text-foreground/60">
            <tr>
              <th className="px-4 py-2 font-medium">Hizmet</th>
              <th className="px-4 py-2 font-medium">m² fiyatı (USD)</th>
              <th className="px-4 py-2 font-medium">En düşük iş tutarı (USD)</th>
              <th className="px-4 py-2 font-medium">Sitede göster</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.map((r) => (
              <tr key={r.slug}>
                <td className="px-4 py-2 font-medium">{r.name}</td>
                <td className="px-4 py-2">
                  <input name={`price_${r.slug}`} defaultValue={r.price} inputMode="decimal" required aria-label={`${r.name} m² fiyatı`} className="w-28 rounded-md border border-black/15 px-2 py-1.5" />
                </td>
                <td className="px-4 py-2">
                  <input name={`min_${r.slug}`} defaultValue={r.minimum} inputMode="decimal" aria-label={`${r.name} en düşük iş tutarı`} className="w-28 rounded-md border border-black/15 px-2 py-1.5" />
                </td>
                <td className="px-4 py-2">
                  <input type="checkbox" name={`active_${r.slug}`} defaultChecked={r.active} aria-label={`${r.name} sitede gösterilsin`} className="h-4 w-4" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
        <label className="text-sm">
          <span className="font-medium">Fiyat aralığı payı (%)</span>
          <input name="spread" defaultValue={spreadPct} inputMode="decimal" className="mt-1 w-full rounded-md border border-black/15 px-2 py-1.5" />
          <span className="mt-1 block text-xs text-foreground/50">10 yazarsanız 100 $ yerine 90 – 110 $ görünür. 0 tek tutar gösterir.</span>
        </label>
        <label className="text-sm">
          <span className="font-medium">Fiyatın altında görünen not</span>
          <input name="note" defaultValue={note} maxLength={500} className="mt-1 w-full rounded-md border border-black/15 px-2 py-1.5" />
        </label>
      </div>
      {state.error ? <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p> : null}
      {state.ok ? <p role="status" className="text-sm font-medium text-green-700">{state.ok}</p> : null}
      <button type="submit" disabled={pending} className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60">
        {pending ? "Kaydediliyor…" : "Fiyatları kaydet"}
      </button>
    </form>
  );
}
