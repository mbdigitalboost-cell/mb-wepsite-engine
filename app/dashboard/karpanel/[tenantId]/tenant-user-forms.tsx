"use client";

import { useActionState, useId } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/lib/utils/input-classes";
import { TempPasswordReveal } from "@/app/dashboard/users/temp-password-reveal";
import { addTenantUserAction, resetTenantUserPasswordAction } from "../actions";
import { initialTenantUserFormState } from "../form-state";

/** [panel] Kârdayım tenant kullanıcı formları: ekleme + tek seferlik şifre sıfırlama. */

export function AddTenantUserForm({ tenantId }: { tenantId: string }) {
  const [state, formAction, pending] = useActionState(addTenantUserAction, initialTenantUserFormState);
  const formId = useId();

  if (state.success) {
    return <TempPasswordReveal email={state.success.email} tempPassword={state.success.tempPassword} />;
  }

  return (
    <form action={formAction} className="grid max-w-xl gap-3 sm:grid-cols-[1fr_1fr_auto_auto]">
      <input type="hidden" name="tenantId" value={tenantId} />
      <input aria-label="Ad soyad" id={`${formId}-fullName`} name="fullName" type="text" required placeholder="Ad soyad" className={inputClasses} />
      <input aria-label="E-posta" id={`${formId}-email`} name="email" type="email" required placeholder="E-posta" className={inputClasses} />
      <select aria-label="Rol" name="role" defaultValue="staff" className={inputClasses}>
        <option value="staff">Personel</option>
        <option value="owner">Sahip</option>
      </select>
      <Button type="submit" disabled={pending}>{pending ? "…" : "Ekle"}</Button>
      {state.error ? <p className="text-sm text-red-600 sm:col-span-4">{state.error}</p> : null}
    </form>
  );
}

export function ResetTenantUserPasswordForm({ tenantId, authUserId, email }: { tenantId: string; authUserId: string; email: string }) {
  const [state, formAction, pending] = useActionState(resetTenantUserPasswordAction, initialTenantUserFormState);

  if (state.success) {
    return <TempPasswordReveal email={state.success.email} tempPassword={state.success.tempPassword} />;
  }

  return (
    <form action={formAction} className="inline-flex items-center gap-2">
      <input type="hidden" name="tenantId" value={tenantId} />
      <input type="hidden" name="authUserId" value={authUserId} />
      <input type="hidden" name="email" value={email} />
      <button type="submit" disabled={pending} className="text-xs font-medium text-foreground/60 underline-offset-2 hover:text-foreground hover:underline disabled:opacity-50">
        {pending ? "Sıfırlanıyor…" : "Şifre sıfırla"}
      </button>
      {state.error ? <span className="text-xs text-red-600">{state.error}</span> : null}
    </form>
  );
}
