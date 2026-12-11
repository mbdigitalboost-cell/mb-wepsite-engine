"use client";

import { useActionState } from "react";

import { unlockAction, type UnlockState } from "./actions";

/* [belmonta] Gizli portföy kod formu. */

export default function KodForm() {
  const [state, action, pending] = useActionState<UnlockState, FormData>(unlockAction, {});
  return (
    <form action={action} className="gp-form">
      <label htmlFor="gp-kod">Erişim Kodu</label>
      <input
        id="gp-kod"
        name="kod"
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={40}
        required
        placeholder="XXXX-XXXX"
      />
      {state.error ? (
        <p className="gp-error" role="alert">
          {state.error}
        </p>
      ) : null}
      <button className="btn btn-terra" type="submit" disabled={pending}>
        {pending ? "Kontrol ediliyor…" : "Giriş Yap"}
      </button>
    </form>
  );
}
