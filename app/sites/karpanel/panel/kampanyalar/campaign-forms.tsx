"use client";

import { useActionState, useId } from "react";
import { initialPanelFormState } from "../form-state";
import { addOptoutAction, createCampaignAction } from "./actions";

/** [karpanel] Kampanya oluşturma + "beni yazma" formları. */

export function CampaignForm() {
  const [state, formAction, pending] = useActionState(createCampaignAction, initialPanelFormState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <label className="kp-f" htmlFor={`${id}-name`}>Kampanya adı
        <input id={`${id}-name`} name="name" maxLength={120} placeholder="Kasım indirimi" required />
      </label>
      <label className="kp-f" htmlFor={`${id}-msg`}>WhatsApp mesajı — <b>{"{ad}"}</b> yazarsan alıcının adıyla değişir
        <textarea
          id={`${id}-msg`}
          name="message"
          maxLength={1000}
          required
          rows={4}
          placeholder={"Merhaba {ad} 👋 Bu haftaya özel %15 indirim…"}
          style={{ font: "16px Inter, sans-serif", border: "1px solid #c3c6cf", borderRadius: 10, padding: "9px 11px", width: "100%", resize: "vertical" }}
        />
      </label>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
      <div>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Kampanyayı kaydet"}</button>
      </div>
    </form>
  );
}

export function OptoutForm() {
  const [state, formAction, pending] = useActionState(addOptoutAction, initialPanelFormState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 10 }}>
      <div className="kp-formgrid" style={{ gridTemplateColumns: "minmax(170px, 1fr) max-content", alignItems: "end" }}>
        <label className="kp-f" htmlFor={`${id}-phone`}>&quot;Bana yazmayın&quot; diyen numara
          <input id={`${id}-phone`} name="phone" maxLength={24} placeholder="05xx…" required />
        </label>
        <button className="kp-btn" type="submit" disabled={pending}>{pending ? "…" : "Listeden çıkar"}</button>
      </div>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}
