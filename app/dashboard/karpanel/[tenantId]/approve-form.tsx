"use client";

import { useActionState, useId } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/lib/utils/input-classes";
import { approveTenantAction } from "../actions";
import { initialSimpleFormState } from "../form-state";

/**
 * [panel] Üye olma başvurusunu tek tıkla onayla: pending → demo + süre.
 * Varsayılan süre karpanel.settings 'abonelik'.demo_gun'dan gelir — müşteriye
 * üye ol ekranında yazdığımız süreyle aynı olsun diye (koda sabit yazılmaz).
 */
export function ApproveTenantForm({ tenantId, defaultDemoDays }: { tenantId: string; defaultDemoDays: number }) {
  const [state, formAction, pending] = useActionState(approveTenantAction, initialSimpleFormState);
  const formId = useId();

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="tenantId" value={tenantId} />
      <div>
        <label htmlFor={`${formId}-days`} className="mb-1.5 block text-sm font-medium">Demo süresi (gün)</label>
        <input id={`${formId}-days`} name="demoDays" type="number" min={1} max={365} defaultValue={defaultDemoDays} className={inputClasses} style={{ width: 120 }} />
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Onaylanıyor…" : "Onayla ve demoyu başlat"}</Button>
      {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
      {state.success ? <p className="text-sm text-emerald-700">{state.success}</p> : null}
    </form>
  );
}
