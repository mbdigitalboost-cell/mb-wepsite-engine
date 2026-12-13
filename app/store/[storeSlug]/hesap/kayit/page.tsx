import { storeBase } from "@/lib/sites/store-href";
import { notFound, redirect } from "next/navigation";
import { spaceGrotesk } from "@/lib/fonts/store-fonts";
import { getStoreBySlug } from "@/lib/commerce/public/store";
import { createSupabaseStorefrontServerClient } from "@/lib/supabase/storefront-server";
import { Container } from "@/components/ui/container";
import { SignupForm } from "./signup-form";
import { getWelcomeDiscountPercent } from "@/lib/commerce/welcome-discount";

/**
 * FAZ 5.1 — storefront customer signup. `force-dynamic` for the same
 * reason as app/(auth)/login/page.tsx: the "already logged in?" check
 * below must run per-request, never get baked into a static response.
 */
export const dynamic = "force-dynamic";

export default async function StoreSignupPage({ params }: { params: Promise<{ storeSlug: string }> }) {
  const { storeSlug } = await params;
  const store = await getStoreBySlug(storeSlug);
  if (!store) notFound();

  const supabase = await createSupabaseStorefrontServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(`${storeBase(storeSlug)}/hesap`);
  // Vitrin V2 — hoş geldin indirimi (admin → Mağaza → Kargo → İlk üyelik indirimi); 0 ise yazı çıkmaz.
  const welcomePercent = await getWelcomeDiscountPercent(store.id);

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <Container className="flex flex-col items-center py-16">
        <div className="w-full max-w-sm">
          <h1 className={`${spaceGrotesk.className} mb-6 text-center text-xl font-bold text-[#F5F5F5]`}>Hesap Oluştur</h1>
          {welcomePercent > 0 ? (
            <p className="-mt-3 mb-6 text-center text-sm text-(--store-accent-text)">
              Üye ol, ilk siparişinde %{welcomePercent.toLocaleString("tr-TR")} indirim kazan
            </p>
          ) : null}
          <div className="rounded-lg border border-[#292929] bg-[#171717] p-6">
            <SignupForm storeSlug={storeSlug} />
          </div>
        </div>
      </Container>
    </div>
  );
}
