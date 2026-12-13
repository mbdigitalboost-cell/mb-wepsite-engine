"use client";

import { storeBase } from "@/lib/sites/store-href";
import { useActionState, useId } from "react";
import Link from "next/link";
import { spaceGrotesk } from "@/lib/fonts/store-fonts";
import { storefrontInputClasses } from "@/lib/utils/storefront-input-classes";
import { storefrontButtonClasses } from "@/lib/utils/storefront-button-classes";
import { loginAction } from "../actions";
import { initialStoreLoginState } from "../form-state";

export function StoreLoginForm({ storeSlug }: { storeSlug: string }) {
  const [state, formAction, pending] = useActionState(loginAction.bind(null, storeSlug), initialStoreLoginState);
  const formId = useId();

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor={`${formId}-email`} className="mb-1.5 block text-sm font-medium text-[#F5F5F5]">
          E-posta
        </label>
        <input
          id={`${formId}-email`}
          name="email"
          type="email"
          required
          autoComplete="email"
          autoFocus
          className={storefrontInputClasses}
        />
      </div>

      <div>
        <label htmlFor={`${formId}-password`} className="mb-1.5 block text-sm font-medium text-[#F5F5F5]">
          Şifre
        </label>
        <input
          id={`${formId}-password`}
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={storefrontInputClasses}
        />
      </div>

      {state.error ? (
        <p role="alert" className="text-sm text-red-400">
          {state.error}
        </p>
      ) : null}

      <button type="submit" disabled={pending} className={`${spaceGrotesk.className} w-full ${storefrontButtonClasses}`}>
        {pending ? "Giriş yapılıyor..." : "Giriş Yap"}
      </button>

      <p className="text-center text-xs text-[#A3A3A3]">
        <Link href={`${storeBase(storeSlug)}/hesap/sifremi-unuttum`} className="text-(--store-accent-text) underline-offset-2 hover:text-(--store-accent-text-hover) hover:underline">
          Şifremi unuttum
        </Link>
      </p>

      <p className="text-center text-xs text-[#A3A3A3]">
        Hesabınız yok mu?{" "}
        <Link href={`${storeBase(storeSlug)}/hesap/kayit`} className="text-(--store-accent-text) underline-offset-2 hover:text-(--store-accent-text-hover) hover:underline">
          Hesap oluşturun
        </Link>
      </p>
    </form>
  );
}
