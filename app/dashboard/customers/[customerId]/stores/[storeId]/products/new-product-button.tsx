"use client";

import { useFormStatus } from "react-dom";
import { adminButtonClasses } from "@/components/dashboard/ui/button-classes";

/**
 * Faz 37 — "Yeni Ürün": gönderim sürerken devre dışı (çift tıklamayla iki
 * taslak açılmaz). Sunucu ayrıca aynı kullanıcının son 30 dakikadaki boş
 * taslağına yönlendirir (createDraftProductAction).
 */
export function NewProductButton({ label = "Yeni Ürün" }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={adminButtonClasses("primary")}>
      {pending ? "Açılıyor…" : label}
    </button>
  );
}
