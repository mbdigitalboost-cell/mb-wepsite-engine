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
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="requestId" value={requestId} />
      <div className="grid gap-3 sm:grid-cols-[auto_1fr_1fr_auto]">
        <select aria-label="Durum" name="status" defaultValue={status} className={inputClasses}>
          <option value="pending">Bekliyor</option>
          <option value="processing">Hazırlanıyor</option>
          <option value="done">Tamamlandı</option>
          <option value="rejected">Reddedildi</option>
        </select>
        <input aria-label="Rapor linki" name="reportPath" type="url" defaultValue={reportPath} placeholder="Rapor linki (dosya yüklersen otomatik dolar)" className={inputClasses} />
        <input aria-label="Not" name="adminNote" type="text" maxLength={500} defaultValue={adminNote} placeholder="Not (redde müşteriye de gider)" className={inputClasses} />
        <Button type="submit" disabled={pending}>{pending ? "…" : "Kaydet"}</Button>
      </div>
      <label className="flex flex-wrap items-center gap-2 text-sm text-foreground/70">
        <span className="font-medium">Rapor dosyası (.html / .pdf):</span>
        <input aria-label="Rapor dosyası" name="reportFile" type="file" accept=".html,.htm,.pdf" className="text-sm" />
        <span className="text-xs text-foreground/50">Yüklersen biz barındırırız — link alanı kendiliğinden dolar, müşteriye &quot;raporun hazır&quot; maili gider.</span>
      </label>
      {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
      {state.success ? <p className="text-sm text-emerald-700">{state.success}</p> : null}
    </form>
  );
}
