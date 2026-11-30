"use client";

import { useActionState, useId } from "react";
import { karpanelSignInAction } from "./actions";
import { initialKarpanelAuthFormState } from "./auth-form-state";

/** [karpanel] Faz 2c — gerçek giriş formu (Supabase Auth; hesaplar panelden açılır). */
export function KarpanelLoginForm() {
  const [state, formAction, pending] = useActionState(karpanelSignInAction, initialKarpanelAuthFormState);
  const formId = useId();

  return (
    <form action={formAction} className="kp-card" style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="kp-dot">K</span>
        <div>
          <div className="kp-brandname">Kârdayım</div>
          <div className="kp-sub">e-ticaretin kâr paneli</div>
        </div>
      </div>
      <p style={{ margin: 0 }}>Mağaza panelinize giriş yapın.</p>
      <label className="kp-f" htmlFor={`${formId}-email`}>
        E-posta
        <input id={`${formId}-email`} name="email" type="email" autoComplete="username" required />
      </label>
      <label className="kp-f" htmlFor={`${formId}-password`}>
        Şifre
        <input id={`${formId}-password`} name="password" type="password" autoComplete="current-password" required />
      </label>
      {state.error ? (
        <p className="kp-note" style={{ margin: 0, color: "#b4232f", background: "#fdeeee" }}>{state.error}</p>
      ) : null}
      <button className="kp-btn kp-pri" type="submit" disabled={pending}>
        {pending ? "Giriş yapılıyor…" : "Giriş yap"}
      </button>
      <a href="/sifremi-unuttum" style={{ fontSize: 14, textAlign: "center" }}>Şifremi unuttum</a>
      <a href="/uye-ol" className="kp-btn" style={{ justifyContent: "center" }}>
        Hesabın yok mu? Üye ol
      </a>
      <p className="kp-note" style={{ margin: 0 }}>
        Her müşteri yalnız kendi mağazasını görür. Yeni hesaplar kısa bir onaydan sonra açılır.
      </p>
      <a
        className="kp-mbb"
        href="https://www.instagram.com/mbdigitalboost/"
        target="_blank"
        rel="noopener"
        style={{ justifySelf: "center" }}
      >
        Bir <b>MB Digital Boost</b> ürünüdür · @mbdigitalboost
      </a>
    </form>
  );
}
