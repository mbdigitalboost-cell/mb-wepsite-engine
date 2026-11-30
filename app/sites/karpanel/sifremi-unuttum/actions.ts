"use server";

import { z } from "zod";
import { requestKarpanelPasswordReset } from "@/lib/sites/karpanel/password-reset";
import type { KarpanelAuthFormState } from "../auth-form-state";

/** [karpanel] Şifremi unuttum — sonuç her durumda aynı (hesap taraması yok). */
export async function karpanelForgotPasswordAction(
  _prev: KarpanelAuthFormState & { done?: boolean },
  formData: FormData,
): Promise<KarpanelAuthFormState & { done?: boolean }> {
  const parsed = z.string().trim().email("Geçerli bir e-posta gir.").safeParse(formData.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz e-posta." };
  await requestKarpanelPasswordReset(parsed.data);
  return { error: null, done: true };
}
