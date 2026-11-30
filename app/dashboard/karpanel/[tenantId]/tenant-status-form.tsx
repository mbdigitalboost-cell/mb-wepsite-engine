"use client";

import { useActionState, useId } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/lib/utils/input-classes";
import { updateTenantStatusAction } from "../actions";
import { initialSimpleFormState } from "../form-state";

interface TenantStatusFormProps {
  tenantId: string;
  status: string;
  demoExpiresAt: string;
  subscriptionUntil: string;
  subscriptionNote: string;
}

/** [panel] Kârdayım tenant durum/demo/abonelik formu. */
export function TenantStatusForm({ tenantId, status, demoExpiresAt, subscriptionUntil, subscriptionNote }: TenantStatusFormProps) {
  const [state, formAction, pending] = useActionState(updateTenantStatusAction, initialSimpleFormState);
  const formId = useId();

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="tenantId" value={tenantId} />
      <div>
        <label htmlFor={`${formId}-status`} className="mb-1.5 block text-sm font-medium">Durum</label>
        <select id={`${formId}-status`} name="status" defaultValue={status} className={inputClasses}>
          <option value="pending">Onay bekliyor</option>
          <option value="demo">Demo</option>
          <option value="active">Aktif abone</option>
          <option value="frozen">Donduruldu</option>
          <option value="closed">Kapalı</option>
        </select>
      </div>
      <div>
        <label htmlFor={`${formId}-demo`} className="mb-1.5 block text-sm font-medium">Demo bitişi</label>
        <input id={`${formId}-demo`} name="demoExpiresAt" type="date" defaultValue={demoExpiresAt} className={inputClasses} />
      </div>
      <div>
        <label htmlFor={`${formId}-sub`} className="mb-1.5 block text-sm font-medium">Abonelik bitişi</label>
        <input id={`${formId}-sub`} name="subscriptionUntil" type="date" defaultValue={subscriptionUntil} className={inputClasses} />
      </div>
      <div>
        <label htmlFor={`${formId}-note`} className="mb-1.5 block text-sm font-medium">Not (lansman fiyatı vb.)</label>
        <input id={`${formId}-note`} name="subscriptionNote" type="text" maxLength={300} defaultValue={subscriptionNote} className={inputClasses} />
      </div>
      <div className="sm:col-span-2 flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Kaydet"}</Button>
        {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
        {state.success ? <p className="text-sm text-emerald-700">{state.success}</p> : null}
      </div>
    </form>
  );
}
