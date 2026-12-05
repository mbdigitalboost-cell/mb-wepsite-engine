"use client";

import { useActionState, useId } from "react";
import { karpanelForgotPasswordAction } from "./actions";

/** [karpanel] Şifremi unuttum formu. */
export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(karpanelForgotPasswordAction, { error: null });
  const id = useId();
  return (
    <div className="kp-login">
      <form className="kp-card" action={formAction}>
        <span className="kp-dot">K</span>
        <div>
          <div className="kp-brandname">Şifremi unuttum</div>
          <div className="kp-sub">Kârdayım — e-ticaretin kâr paneli</div>
        </div>
        {state.done ? (
          <>
            <p className="kp-note" style={{ margin: 0, background: "#dff3e8", color: "#0b5f41" }}>
              Eğer bu e-posta bir Kârdayım hesabına bağlıysa sıfırlama bağlantısı gönderdik — gelen kutunu (ve spam&apos;i) kontrol et. Bağlantı 1 saat geçerli.
            </p>
            <a className="kp-btn" href="/giris">Girişe dön</a>
          </>
        ) : (
          <>
            <label className="kp-f" htmlFor={`${id}-email`}>E-posta
              <input id={`${id}-email`} name="email" type="email" required autoComplete="email" placeholder="ornek@posta.com" />
            </label>
            {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
            <button className="kp-btn kp-pri" type="submit" disabled={pending}>
              {pending ? "Gönderiliyor…" : "Sıfırlama bağlantısı gönder"}
            </button>
            <a href="/giris" style={{ fontSize: 14, textAlign: "center" }}>Girişe dön</a>
          </>
        )}
      </form>
    </div>
  );
}
