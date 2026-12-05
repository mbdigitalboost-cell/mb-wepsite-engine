"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createKarpanelDataClient } from "@/lib/sites/karpanel/auth";
import { provisionKarpanelSignup } from "@/lib/sites/karpanel/signup";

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

  // Hesap Kârdayım'e bağlı mı? (aynı auth havuzunu başka ürünler de kullanıyor)
  const data = await createKarpanelDataClient();
  const { data: membership } = await data.from("tenant_users").select("id").limit(1).maybeSingle();
  if (!membership) {
    await supabase.auth.signOut();
    return { error: "Bu hesap bir Kârdayım mağazasına bağlı değil. Bize ulaş: @mbdigitalboost" };
  }

  redirect("/panel");
}

const signUpSchema = z
  .object({
    storeName: z.string().trim().min(2, "Mağaza adı en az 2 karakter olmalı.").max(120),
    fullName: z.string().trim().min(1, "Ad soyad gerekli.").max(120),
    email: z.string().trim().email("Geçerli bir e-posta girin."),
    phone: z.string().trim().regex(/^[0-9+() -]{10,20}$/, "Geçerli bir telefon girin (WhatsApp için)."),
    password: z.string().min(8, "Şifre en az 8 karakter olmalı."),
    passwordAgain: z.string(),
  })
  .refine((value) => value.password === value.passwordAgain, { message: "Şifreler aynı değil.", path: ["passwordAgain"] });

/**
 * Üye ol: hesap anında açılır, mağaza "pending" (onay bekliyor) kilidiyle
 * başlar — onay yalnız admin panelinden verilir. E-posta hiç gönderilmez.
 */
export async function karpanelSignUpAction(
  _prev: KarpanelAuthFormState,
  formData: FormData,
): Promise<KarpanelAuthFormState> {
  // Bot tuzağı: görünmez "website" alanını dolduran formlar sessizce girişe döner.
  if (String(formData.get("website") ?? "").trim() !== "") redirect("/");

  const parsed = signUpSchema.safeParse({
    storeName: formData.get("storeName"),
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
    passwordAgain: formData.get("passwordAgain"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz form." };
  const { storeName, fullName, email, phone, password } = parsed.data;

  // Koşul onayı zorunlu (tarayıcı required'ı atlanabilir — sunucuda da bak).
  if (formData.get("acceptTerms") !== "yes") {
    return { error: "Devam etmek için koşulları onaylaman gerekiyor." };
  }
  const planChoice = formData.get("planChoice") === "monthly" ? "monthly" : "demo";

  // Beklenmedik hata da müşteriye ham hata metni olarak gitmesin (redirect
  // Next.js'te throw ile çalıştığı için YALNIZ bu çağrı try içinde).
  let result;
  try {
    result = await provisionKarpanelSignup({ storeName, fullName, email, phone, password, planChoice });
  } catch (error) {
    console.error("[karpanel-signup] beklenmedik hata:", error);
    return { error: "Başvuru alınamadı — bizden kaynaklı bir aksaklık. Birkaç dakika sonra tekrar dene; sürerse Instagram'dan @mbdigitalboost'a yaz." };
  }
  if (!result.ok) return { error: result.error ?? "Başvuru alınamadı." };

  // Hesap hazır: oturumu açıp onay-bekliyor ekranına götür.
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Hesabın açıldı ama giriş yapılamadı; giriş ekranından dene." };
  redirect("/panel");
}

export async function karpanelSignOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/giris");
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
  if (!user) redirect("/giris");

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    data: { must_change_password: false },
  });
  if (error) return { error: `Şifre güncellenemedi: ${error.message}` };

  redirect("/panel");
}
