"use client";

import { useActionState, useId } from "react";
import { initialPanelFormState } from "../form-state";
import { requestAnalysisAction } from "./actions";

/** [karpanel] Pazar Radarı talep formu. */
export function AnalysisRequestForm() {
  const [state, formAction, pending] = useActionState(requestAnalysisAction, initialPanelFormState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <div className="kp-formgrid" style={{ gridTemplateColumns: "minmax(220px, 2fr) minmax(150px, 1fr) max-content", alignItems: "end" }}>
        <label className="kp-f" htmlFor={`${id}-url`}>Rakip site / ürün adresi
          <input id={`${id}-url`} name="url" type="url" maxLength={500} placeholder="https://rakipsite.com" required />
        </label>
        <label className="kp-f" htmlFor={`${id}-kind`}>Analiz türü
          <select id={`${id}-kind`} name="kind" defaultValue="deep">
            <option value="deep">Derin (1 kredi)</option>
            <option value="lite">Lite (abonelik dahili)</option>
          </select>
        </label>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Gönderiliyor…" : "Talep et"}</button>
      </div>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}
