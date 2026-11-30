"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { resetKarpanelPassword } from "@/lib/sites/karpanel/password-reset";
import type { KarpanelAuthFormState } from "../auth-form-state";

/** [karpanel] Token'lı şifre yenileme. Başarıda girişe döner. */
export async function karpanelResetPasswordAction(
  _prev: KarpanelAuthFormState,
  formData: FormData,
): Promise<KarpanelAuthFormState> {
  const parsed = z
    .object({
      token: z.string().trim().min(10, "Bağlantı geçersiz."),
      password: z.string().min(8, "Şifre en az 8 karakter olmalı.").max(72),
      passwordAgain: z.string(),
    })
    .safeParse({
      token: formData.get("token"),
      password: formData.get("password"),
      passwordAgain: formData.get("passwordAgain"),
    });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form." };
  if (parsed.data.password !== parsed.data.passwordAgain) return { error: "Şifreler aynı değil." };

  const error = await resetKarpanelPassword(parsed.data.token, parsed.data.password);
  if (error) return { error };
  redirect("/?sifre=yenilendi");
}
