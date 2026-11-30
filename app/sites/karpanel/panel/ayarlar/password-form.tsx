"use client";

import { useActionState, useId } from "react";
import { karpanelChangePasswordAction } from "../../actions";
import { initialKarpanelAuthFormState } from "../../auth-form-state";

/** [karpanel] Ayarlar içi şifre değiştirme (başarıda /panel'e döner). */
export function SettingsPasswordForm() {
  const [state, formAction, pending] = useActionState(karpanelChangePasswordAction, initialKarpanelAuthFormState);
  const id = useId();
  return (
    <form action={formAction} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
      <label className="kp-f" htmlFor={`${id}-p1`}>Yeni şifre
        <input id={`${id}-p1`} name="password" type="password" minLength={8} required autoComplete="new-password" />
      </label>
      <label className="kp-f" htmlFor={`${id}-p2`}>Yeni şifre (tekrar)
        <input id={`${id}-p2`} name="passwordAgain" type="password" minLength={8} required autoComplete="new-password" />
      </label>
      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      <div>
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Şifreyi değiştir"}</button>
      </div>
    </form>
  );
}
