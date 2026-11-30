"use client";

import { useActionState, useId } from "react";
import { upsertAdSpendAction } from "../actions";
import { initialPanelFormState } from "../form-state";

/** [karpanel] Günlük reklam harcaması girişi (aynı gün + kaynak üzerine yazar). */
export function AdSpendForm({ today }: { today: string }) {
  const [state, formAction, pending] = useActionState(upsertAdSpendAction, initialPanelFormState);
  const formId = useId();
  return (
    <form action={formAction} className="kp-formgrid" style={{ alignItems: "end" }}>
      <label className="kp-f" htmlFor={`${formId}-date`}>Tarih<input id={`${formId}-date`} name="spendDate" type="date" defaultValue={today} required /></label>
      <label className="kp-f" htmlFor={`${formId}-source`}>Kaynak
        <select id={`${formId}-source`} name="source" defaultValue="Meta">
          <option>Meta</option>
          <option>Google</option>
          <option>TikTok</option>
          <option>Diğer</option>
        </select>
      </label>
      <label className="kp-f" htmlFor={`${formId}-amount`}>Harcama (₺)<input id={`${formId}-amount`} name="amount" type="number" min={0} step="0.01" required /></label>
      <div>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Kaydet"}</button>
      </div>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14, gridColumn: "1/-1" }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14, gridColumn: "1/-1" }}>{state.success}</p> : null}
    </form>
  );
}
