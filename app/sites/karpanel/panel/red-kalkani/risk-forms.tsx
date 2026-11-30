"use client";

import { useActionState, useId } from "react";
import { initialPanelFormState } from "../form-state";
import { initialRiskQueryState } from "./form-state";
import { addRiskEntryAction, riskQueryAction, syncRiskFromOrdersAction } from "./actions";

/** [karpanel] Red Kalkanı istemci formları: sorgu, elle işaretleme, siparişten toplu işleme. */

export function RiskQueryForm() {
  const [state, formAction, pending] = useActionState(riskQueryAction, initialRiskQueryState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <div className="kp-formgrid" style={{ gridTemplateColumns: "minmax(180px, 1fr) max-content", alignItems: "end" }}>
        <label className="kp-f" htmlFor={`${id}-phone`}>Telefon numarası
          <input id={`${id}-phone`} name="phone" maxLength={24} placeholder="05xx xxx xx xx" required />
        </label>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Sorgulanıyor…" : "Sorgula"}</button>
      </div>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.count !== null ? (
        state.count === 0 ? (
          <p className="kp-note" style={{ margin: 0, background: "#dff3e8", color: "#0b5f41" }}>
            ✅ <b>{state.phone}</b> havuzda temiz — hiçbir mağazada işaretli değil.
          </p>
        ) : (
          <p className="kp-note" style={{ margin: 0, background: "#ffe4de", color: "#8f1f30" }}>
            ⚠️ <b>{state.phone}</b> <b>{state.count} mağazanın</b> risk havuzunda işaretli. Kapıda ödeme yerine ön ödeme iste ya da aramadan onaylama.
          </p>
        )
      ) : null}
    </form>
  );
}

export function RiskSyncForm() {
  const [state, formAction, pending] = useActionState(syncRiskFromOrdersAction, initialPanelFormState);
  return (
    <form action={formAction} style={{ display: "grid", gap: 8, justifyItems: "start" }}>
      <button className="kp-btn" type="submit" disabled={pending}>
        {pending ? "İşleniyor…" : "İade + ulaşılamayan siparişlerimi havuza işle"}
      </button>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}

export function RiskAddForm() {
  const [state, formAction, pending] = useActionState(addRiskEntryAction, initialPanelFormState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <div className="kp-formgrid" style={{ gridTemplateColumns: "minmax(160px, 1fr) minmax(140px, 1fr) max-content", alignItems: "end" }}>
        <label className="kp-f" htmlFor={`${id}-phone`}>Telefon
          <input id={`${id}-phone`} name="phone" maxLength={24} placeholder="05xx…" required />
        </label>
        <label className="kp-f" htmlFor={`${id}-reason`}>Sebep
          <select id={`${id}-reason`} name="reason" defaultValue="İade/red">
            <option>İade/red</option><option>Ulaşılamadı</option><option>Sahte sipariş</option>
          </select>
        </label>
        <button className="kp-btn" type="submit" disabled={pending}>{pending ? "…" : "İşaretle"}</button>
      </div>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}
