"use client";

import { useActionState, useId } from "react";
import { karpanelResetPasswordAction } from "./actions";

/** [karpanel] Yeni şifre formu (e-postadaki bağlantıdan gelinir). */
export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(karpanelResetPasswordAction, { error: null });
  const id = useId();
  return (
    <div className="kp-login">
      <form className="kp-card" action={formAction}>
        <span className="kp-dot">K</span>
        <div>
          <div className="kp-brandname">Yeni şifre belirle</div>
          <div className="kp-sub">Kârdayım — e-ticaretin kâr paneli</div>
        </div>
        <input type="hidden" name="token" value={token} />
        <label className="kp-f" htmlFor={`${id}-p1`}>Yeni şifre
          <input id={`${id}-p1`} name="password" type="password" minLength={8} required autoComplete="new-password" />
        </label>
        <label className="kp-f" htmlFor={`${id}-p2`}>Yeni şifre (tekrar)
          <input id={`${id}-p2`} name="passwordAgain" type="password" minLength={8} required autoComplete="new-password" />
        </label>
        {state.error ? (
          <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>
            {state.error} {state.error.includes("Yeniden") ? <a href="/sifremi-unuttum" style={{ fontWeight: 600 }}>Yeni bağlantı iste</a> : null}
          </p>
        ) : null}
        <button className="kp-btn kp-pri" type="submit" disabled={pending}>
          {pending ? "Kaydediliyor…" : "Şifreyi kaydet ve giriş yap"}
        </button>
      </form>
    </div>
  );
}
