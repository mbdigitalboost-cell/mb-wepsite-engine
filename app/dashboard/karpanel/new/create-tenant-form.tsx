"use client";

import { useActionState, useId } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/lib/utils/input-classes";
import { TempPasswordReveal } from "@/app/dashboard/users/temp-password-reveal";
import { createTenantAction } from "../actions";
import { initialCreateTenantFormState } from "../form-state";

/** [panel] Kârdayım yeni müşteri formu (CreateUserForm deseni + tek seferlik şifre gösterimi). */
export function CreateTenantForm() {
  const [state, formAction, pending] = useActionState(createTenantAction, initialCreateTenantFormState);
  const formId = useId();

  if (state.success) {
    return (
      <div className="space-y-4">
        <p className="text-sm">
          <b>{state.success.tenantName}</b> açıldı.{" "}
          <Link href={`/dashboard/karpanel/${state.success.tenantId}`} className="underline underline-offset-2">
            Müşteri sayfasına git
          </Link>
        </p>
        <TempPasswordReveal email={state.success.email} tempPassword={state.success.tempPassword} />
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor={`${formId}-name`} className="mb-1.5 block text-sm font-medium">Mağaza adı</label>
        <input id={`${formId}-name`} name="name" type="text" required maxLength={120} className={inputClasses} placeholder="Floriva" />
      </div>
      <div>
        <label htmlFor={`${formId}-slug`} className="mb-1.5 block text-sm font-medium">Kısa ad (slug)</label>
        <input
          id={`${formId}-slug`}
          name="slug"
          type="text"
          required
          pattern="[a-z0-9-]{2,60}"
          className={inputClasses}
          placeholder="floriva"
        />
        <p className="mt-1 text-xs text-foreground/50">Küçük harf, rakam ve tire. Değiştirilemez.</p>
      </div>
      <div>
        <label htmlFor={`${formId}-fullName`} className="mb-1.5 block text-sm font-medium">Sahibinin adı soyadı</label>
        <input id={`${formId}-fullName`} name="fullName" type="text" required className={inputClasses} />
      </div>
      <div>
        <label htmlFor={`${formId}-email`} className="mb-1.5 block text-sm font-medium">Sahibinin e-postası</label>
        <input id={`${formId}-email`} name="email" type="email" required className={inputClasses} />
      </div>
      <div>
        <label htmlFor={`${formId}-demoDays`} className="mb-1.5 block text-sm font-medium">Demo süresi (gün)</label>
        <input id={`${formId}-demoDays`} name="demoDays" type="number" min={0} max={365} defaultValue={14} className={inputClasses} />
        <p className="mt-1 text-xs text-foreground/50">0 = demo süresi yok (doğrudan abonelik için durumu sonra &quot;Aktif&quot; yap).</p>
      </div>
      {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Açılıyor…" : "Müşteriyi aç"}</Button>
    </form>
  );
}
