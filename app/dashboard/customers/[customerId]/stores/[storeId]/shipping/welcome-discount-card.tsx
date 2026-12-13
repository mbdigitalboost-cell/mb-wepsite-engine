import { createSupabaseServerClient } from "@/lib/supabase/server";
import { welcomeDiscountPercentFromSettings } from "@/lib/commerce/welcome-discount-rules";
import { ConfirmSubmitButton } from "../returns/confirm-submit-button";
import { updateWelcomeDiscountAction } from "./welcome-discount-actions";

const inputClasses =
  "mt-1 w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm focus-visible:border-brand-accent focus-visible:outline-none";

/**
 * Vitrin V2 — "İlk üyelik indirimi" kartı (Mağaza → Kargo, kargo ücreti kartının altında).
 * Yeni üye olan müşterinin ilk siparişine otomatik, tek seferlik yüzde indirim.
 */
export async function WelcomeDiscountCard({
  customerId,
  storeId,
  scopeLabel,
  status,
}: {
  customerId: string;
  storeId: string;
  scopeLabel: string;
  status?: string;
}) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("store_settings").select("customer_settings").eq("store_id", storeId).maybeSingle();
  const percent = welcomeDiscountPercentFromSettings(data?.customer_settings);

  return (
    <section id="hosgeldin-indirimi" className="mt-8 rounded-lg border border-black/10 p-4">
      <h2 className="text-sm font-semibold tracking-tight">İlk üyelik (hoş geldin) indirimi</h2>
      <p className="mt-1 max-w-2xl text-xs text-foreground/60">
        Mağazaya yeni üye olan müşterinin ilk siparişine otomatik ve tek seferlik uygulanır (kod gerekmez; misafir alışverişte yoktur).
        Müşteri indirim kodu girerse kod geçerli olur. Havale/EFT indirimi bununla birleşir. Header&apos;daki &quot;İlk siparişe %X&quot; etiketi
        ve kayıt sayfasındaki açıklama bu değerden gelir. 0 = kapalı. Değişiklik yalnız bundan sonra üye olanları etkiler.
      </p>
      {status === "kaydedildi" ? <p className="mt-3 text-sm text-green-700">Hoş geldin indirimi kaydedildi.</p> : null}
      {status === "hata" ? <p className="mt-3 text-sm text-red-700">Kaydedilemedi; 0 ile 50 arasında bir yüzde girin.</p> : null}

      <form action={updateWelcomeDiscountAction.bind(null, customerId, storeId)} className="mt-4 grid max-w-2xl gap-4 sm:grid-cols-2">
        <label className="text-sm">
          İlk üyelik indirimi (%)
          <input name="welcomeDiscountPercent" inputMode="decimal" defaultValue={String(percent)} className={inputClasses} />
        </label>
        <div className="flex items-end">
          <ConfirmSubmitButton
            label="Hoş geldin indirimini kaydet"
            confirmText={`${scopeLabel}\n\nİlk üyelik indirimi değiştirilsin mi? Bundan sonra üye olanlar bu yüzdeyi alır.`}
          />
        </div>
      </form>
    </section>
  );
}
