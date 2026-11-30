"use client";

import { useActionState, useId } from "react";
import { initialPanelFormState } from "../form-state";
import { connectMetaAction, enableKargoAction } from "./actions";

/** [karpanel] Meta + Basit Kargo bağlama formları. */

export function MetaConnectForm({ adAccountId }: { adAccountId: string | null }) {
  const [state, formAction, pending] = useActionState(connectMetaAction, initialPanelFormState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <div className="kp-formgrid" style={{ gridTemplateColumns: "minmax(180px, 1fr) minmax(220px, 2fr) max-content", alignItems: "end" }}>
        <label className="kp-f" htmlFor={`${id}-act`}>Reklam hesabı kimliği
          <input id={`${id}-act`} name="adAccountId" defaultValue={adAccountId ?? ""} placeholder="act_1234567890" required />
        </label>
        <label className="kp-f" htmlFor={`${id}-token`}>Erişim belirteci (60 günlük)
          <input id={`${id}-token`} name="accessToken" type="password" placeholder="EAAG…" required autoComplete="off" />
        </label>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Bağlanıyor…" : adAccountId ? "Belirteci yenile" : "Bağla"}</button>
      </div>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14, fontWeight: 600 }}>{state.success}</p> : null}
    </form>
  );
}

export function KargoEnableForm() {
  const [state, formAction, pending] = useActionState(enableKargoAction, initialPanelFormState);
  return (
    <form action={formAction} style={{ display: "grid", gap: 8, justifyItems: "start" }}>
      <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Oluşturuluyor…" : "Webhook adresimi oluştur"}</button>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
    </form>
  );
}

export function CopyField({ value }: { value: string }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <code style={{ background: "#f4f5f6", border: "1px solid #e2e3e6", borderRadius: 8, padding: "8px 10px", fontSize: 13, wordBreak: "break-all", flex: "1 1 280px" }}>{value}</code>
      <button
        type="button"
        className="kp-btn kp-sm"
        onClick={() => {
          void navigator.clipboard?.writeText(value);
        }}
      >
        Kopyala
      </button>
    </div>
  );
}
