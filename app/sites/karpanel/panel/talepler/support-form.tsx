"use client";

import { useActionState, useId } from "react";
import { initialPanelFormState } from "../form-state";
import { createSupportRequestAction } from "./actions";

/** [karpanel] Talep formu. */
export function SupportRequestForm() {
  const [state, formAction, pending] = useActionState(createSupportRequestAction, initialPanelFormState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <label className="kp-f" htmlFor={`${id}-subject`}>Konu
        <input id={`${id}-subject`} name="subject" maxLength={160} placeholder="Kredi yüklemek istiyorum / bir özellik isteği / sorun…" required />
      </label>
      <label className="kp-f" htmlFor={`${id}-message`}>Talebin
        <textarea
          id={`${id}-message`}
          name="message"
          maxLength={2000}
          rows={4}
          required
          placeholder="Ne lazımsa yaz — en kısa sürede dönüyoruz."
          style={{ font: "16px Inter, sans-serif", border: "1px solid #c3c6cf", borderRadius: 10, padding: "9px 11px", width: "100%", resize: "vertical" }}
        />
      </label>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.success ? <p style={{ margin: 0, color: "#0b8f5f", fontSize: 14 }}>{state.success}</p> : null}
      <div>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Gönderiliyor…" : "Talebi gönder"}</button>
      </div>
    </form>
  );
}
