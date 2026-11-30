import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { CreateTenantForm } from "./create-tenant-form";

/** [panel] Kârdayım — yeni müşteri (tenant) açma. Faz 2b. */
export default async function NewKarpanelTenantPage() {
  await requireAdmin();
  return (
    <div className="max-w-xl">
      <Link href="/dashboard/karpanel" className="text-sm text-foreground/50 hover:text-foreground">
        ← Kârdayım
      </Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">Yeni Kârdayım müşterisi</h1>
      <p className="mt-1 text-sm text-foreground/60">
        Mağaza kaydı ve sahibinin giriş hesabı birlikte açılır. Geçici şifre bir kez gösterilir; müşteriye
        WhatsApp&apos;tan ya da e-postayla sen iletirsin (sistem e-posta göndermez).
      </p>
      <div className="mt-6 rounded-lg border border-black/10 p-5">
        <CreateTenantForm />
      </div>
    </div>
  );
}
