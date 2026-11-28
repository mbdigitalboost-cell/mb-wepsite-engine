"use client";

import { useFormStatus } from "react-dom";
import { adminButtonClasses } from "@/components/dashboard/ui/button-classes";

interface OrderBulkSubmitButtonProps {
  label: string;
  pendingLabel: string;
  variant?: "outline" | "primary";
  formAction?: (formData: FormData) => Promise<void>;
  /** Faz 29 — "Müşteri · Mağaza": onay penceresinde gösterilir. */
  scopeLabel?: string;
}

/**
 * "Uygula Butonu Çalışmıyor Gibi Görünüyor" ACİL devir metni — gerçek kök
 * neden: hiçbir toplu aksiyon butonu submit sırasında disabled/loading
 * olmuyordu (useFormStatus hiç kullanılmıyordu) — kullanıcı "hiçbir şey
 * olmadı" diye defalarca tıkladı, her tıklama GERÇEK bir isteğe dönüştü
 * (Vercel function loglarında ~40 saniyede 8 ayrı POST olarak görüldü,
 * Supabase'de de GERÇEK bir toplu UPDATE'in çalıştığı doğrulandı — yani
 * backend hiç bozuk değildi, sadece geri bildirim yoktu).
 *
 * useFormStatus() SADECE çevreleyen <form>'un bir alt bileşeninden
 * çağrılabilir — bu yüzden bu küçük "use client" bileşene çıkarıldı,
 * page.tsx hâlâ bir Server Component. `pending`, formdaki HERHANGİ bir
 * submit devam ederken true olur, bu yüzden aynı formdaki TÜM
 * OrderBulkSubmitButton örnekleri (genel "Uygula" + duruma özel hızlı
 * buton) submit sırasında BİRLİKTE disabled olur — hangi buton
 * tıklanırsa tıklansın, ikinci bir tıklama artık mümkün değil.
 */
export function OrderBulkSubmitButton({ label, pendingLabel, variant = "outline", formAction, scopeLabel }: OrderBulkSubmitButtonProps) {
  const { pending } = useFormStatus();

  // Admin Yenileme Faz 2 — yalnız görünüm: panelin ortak düğme sınıfları (davranış aynı).
  const className = adminButtonClasses(variant === "primary" ? "primary" : "secondary");

  return (
    <button
      type="submit"
      formAction={formAction}
      disabled={pending}
      className={className}
      onClick={(event) => {
        // Faz 29 — toplu işlem öncesi: hangi müşteride, kaç sipariş.
        if (!scopeLabel) return;
        const form = event.currentTarget.form;
        const count = form ? form.querySelectorAll('input[name="orderIds"]:checked').length : 0;
        if (count === 0) {
          event.preventDefault();
          window.alert("Önce en az bir sipariş seçin.");
          return;
        }
        if (!window.confirm(`${scopeLabel}\n\n${count} sipariş için "${label}" uygulanacak. Devam edilsin mi?`)) {
          event.preventDefault();
        }
      }}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
