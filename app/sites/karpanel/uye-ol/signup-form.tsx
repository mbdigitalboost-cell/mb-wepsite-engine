"use client";

import { useActionState, useId } from "react";
import { karpanelSignUpAction } from "../actions";
import { initialKarpanelAuthFormState } from "../auth-form-state";

/** [karpanel] Üye olma formu — hesap anında açılır, mağaza onay bekleyerek başlar. */
export function KarpanelSignupForm() {
  const [state, formAction, pending] = useActionState(karpanelSignUpAction, initialKarpanelAuthFormState);
  const formId = useId();

  return (
    <form action={formAction} className="kp-card" style={{ display: "grid", gap: 14, maxWidth: 440 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="kp-dot">K</span>
        <div>
          <div className="kp-brandname">Üye ol</div>
          <div className="kp-sub">Kârdayım — e-ticaretin kâr paneli</div>
        </div>
      </div>
      <p style={{ margin: 0 }}>Hesabın hemen açılır; mağazan kısa bir onaydan sonra kullanıma hazır olur.</p>
      {/* Bot tuzağı: insanlar görmez, botlar doldurur. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
      <label className="kp-f" htmlFor={`${formId}-store`}>
        Mağaza adı
        <input id={`${formId}-store`} name="storeName" type="text" required minLength={2} maxLength={120} placeholder="örn. Floriva" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-name`}>
        Ad soyad
        <input id={`${formId}-name`} name="fullName" type="text" required autoComplete="name" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-email`}>
        E-posta
        <input id={`${formId}-email`} name="email" type="email" required autoComplete="email" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-phone`}>
        Telefon (WhatsApp)
        <input id={`${formId}-phone`} name="phone" type="tel" required autoComplete="tel" placeholder="05xx xxx xx xx" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-p1`}>
        Şifre
        <input id={`${formId}-p1`} name="password" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      <label className="kp-f" htmlFor={`${formId}-p2`}>
        Şifre (tekrar)
        <input id={`${formId}-p2`} name="passwordAgain" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      {state.error ? (
        <p className="kp-note" style={{ margin: 0, color: "#b4232f", background: "#fdeeee" }}>{state.error}</p>
      ) : null}
      <button className="kp-btn kp-pri" type="submit" disabled={pending}>
        {pending ? "Hesap açılıyor…" : "Üye ol"}
      </button>
      <a href="/" className="kp-sub" style={{ textAlign: "center", textDecoration: "underline" }}>
        Zaten hesabın var mı? Giriş yap
      </a>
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
