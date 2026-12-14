"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  clearFails,
  GIZLI_COOKIE,
  GIZLI_COOKIE_MAX_AGE,
  isBlocked,
  recordFail,
} from "@/lib/sites/belmonta/gizli-portfoy";
import { cookieValueForCode } from "@/lib/sites/belmonta/gizli-access";

/* [belmonta] Gizli portföy kod doğrulaması (sunucu eylemi). */

export interface UnlockState {
  error?: string;
}

export async function unlockAction(_prev: UnlockState, formData: FormData): Promise<UnlockState> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "bilinmiyor";
  if (isBlocked(ip)) return { error: "Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin." };

  const input = String(formData.get("kod") ?? "").slice(0, 40);
  const token = await cookieValueForCode(input);
  if (!token) {
    recordFail(ip);
    await new Promise((r) => setTimeout(r, 700));
    return { error: "Kod geçersiz. Kodu Eren Bey'den WhatsApp ile isteyebilirsiniz." };
  }

  clearFails(ip);
  (await cookies()).set(GIZLI_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: GIZLI_COOKIE_MAX_AGE,
  });
  redirect("/gizli-portfoy");
}

export async function lockAction(): Promise<void> {
  (await cookies()).delete(GIZLI_COOKIE);
  redirect("/gizli-portfoy");
}
