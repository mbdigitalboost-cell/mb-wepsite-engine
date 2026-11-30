"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createKarpanelDataClient } from "@/lib/sites/karpanel/auth";

/**
 * [karpanel] Faz 2c — giriş/çıkış/şifre action'ları. Yalnız anon key +
 * kullanıcının kendi oturumu; RLS geçerli. Hesaplar panelden açılır
 * (app/dashboard/karpanel), burada kayıt akışı bilerek yok.
 */

import type { KarpanelAuthFormState } from "./auth-form-state";

const signInSchema = z.object({
  email: z.string().trim().email("Geçerli bir e-posta girin."),
  password: z.string().min(1, "Şifre gerekli."),
});

export async function karpanelSignInAction(
  _prev: KarpanelAuthFormState,
  formData: FormData,
): Promise<KarpanelAuthFormState> {
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: "E-posta ya da şifre hatalı. Giriş bilgilerini MB Digital Boost'tan aldığın gibi gir." };
  }

  // Hesap KârPanel'e bağlı mı? (aynı auth havuzunu başka ürünler de kullanıyor)
  const data = await createKarpanelDataClient();
  const { data: membership } = await data.from("tenant_users").select("id").limit(1).maybeSingle();
  if (!membership) {
    await supabase.auth.signOut();
    return { error: "Bu hesap bir KârPanel mağazasına bağlı değil. Bize ulaş: @mbdigitalboost" };
  }

  redirect("/panel");
}

export async function karpanelSignOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}

const passwordSchema = z.object({
  password: z.string().min(8, "Şifre en az 8 karakter olmalı."),
  passwordAgain: z.string(),
});

export async function karpanelChangePasswordAction(
  _prev: KarpanelAuthFormState,
  formData: FormData,
): Promise<KarpanelAuthFormState> {
  const parsed = passwordSchema.safeParse({
    password: formData.get("password"),
    passwordAgain: formData.get("passwordAgain"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form." };
  if (parsed.data.password !== parsed.data.passwordAgain) return { error: "Şifreler aynı değil." };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    data: { must_change_password: false },
  });
  if (error) return { error: `Şifre güncellenemedi: ${error.message}` };

  redirect("/panel");
}
