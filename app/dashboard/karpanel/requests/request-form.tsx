"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/lib/utils/input-classes";
import { updateRequestAction } from "../actions";
import { initialSimpleFormState } from "../form-state";

interface RequestFormProps {
  requestId: string;
  status: string;
  adminNote: string;
  reportPath: string;
}

/** [panel] Pazar Radarı talebinin durum/rapor formu. */
export function RequestForm({ requestId, status, adminNote, reportPath }: RequestFormProps) {
  const [state, formAction, pending] = useActionState(updateRequestAction, initialSimpleFormState);

  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-[auto_1fr_1fr_auto]">
      <input type="hidden" name="requestId" value={requestId} />
      <select aria-label="Durum" name="status" defaultValue={status} className={inputClasses}>
        <option value="pending">Bekliyor</option>
        <option value="processing">Hazırlanıyor</option>
        <option value="done">Tamamlandı</option>
        <option value="rejected">Reddedildi</option>
      </select>
      <input aria-label="Rapor linki" name="reportPath" type="url" defaultValue={reportPath} placeholder="Rapor linki" className={inputClasses} />
      <input aria-label="Not" name="adminNote" type="text" maxLength={500} defaultValue={adminNote} placeholder="Not (müşteri görmez)" className={inputClasses} />
      <Button type="submit" disabled={pending}>{pending ? "…" : "Kaydet"}</Button>
      {state.error ? <p className="text-sm text-red-600 sm:col-span-4">{state.error}</p> : null}
      {state.success ? <p className="text-sm text-emerald-700 sm:col-span-4">{state.success}</p> : null}
    </form>
  );
}
