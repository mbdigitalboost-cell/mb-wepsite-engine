"use client";

import { useActionState, useId } from "react";
import { karpanelChangePasswordAction } from "../actions";
import { initialKarpanelAuthFormState } from "../auth-form-state";

/** [karpanel] İlk girişte zorunlu şifre değiştirme (geçici şifre panelden verilir). */
export function KarpanelChangePasswordForm() {
  const [state, formAction, pending] = useActionState(karpanelChangePasswordAction, initialKarpanelAuthFormState);
  const formId = useId();

  return (
    <form action={formAction} className="kp-card" style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="kp-dot">K</span>
        <div className="kp-brandname">Yeni şifre belirle</div>
      </div>
      <p style={{ margin: 0 }}>Geçici şifreyle girdin. Devam etmeden önce kendi şifreni belirle.</p>
      <label className="kp-f" htmlFor={`${formId}-p1`}>
        Yeni şifre
        <input id={`${formId}-p1`} name="password" type="password" minLength={8} autoComplete="new-password" required />
      </label>
      <label className="kp-f" htmlFor={`${formId}-p2`}>
        Yeni şifre (tekrar)
        <input id={`${formId}-p2`} name="passwordAgain" type="password" minLength={8} autoComplete="new-password" required />
      </label>
      {state.error ? (
        <p className="kp-note" style={{ margin: 0, color: "#b4232f", background: "#fdeeee" }}>{state.error}</p>
      ) : null}
      <button className="kp-btn kp-pri" type="submit" disabled={pending}>
        {pending ? "Kaydediliyor…" : "Şifreyi kaydet"}
      </button>
    </form>
  );
}
