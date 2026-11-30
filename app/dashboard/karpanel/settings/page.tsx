import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createKarpanelAdminClient, describeKarpanelDbError } from "../karpanel-db";
import { SettingsForm } from "./settings-form";

/**
 * [panel] Kârdayım ayarları — Faz 2b: abonelik fiyatı, kredi paketleri ve
 * kredi kuralları karpanel.settings'te durur; uygulama ve kredi yükleme
 * buradan okur (hiçbir fiyat koda sabitlenmez).
 */
export default async function KarpanelSettingsPage() {
  await requireAdmin();
  const kp = createKarpanelAdminClient();
  const { data, error } = await kp.from("settings").select("key, value");

  if (error) {
    return <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">{describeKarpanelDbError(error.message)}</p>;
  }
  const byKey = new Map((data ?? []).map((row: { key: string; value: unknown }) => [row.key, row.value]));
  const abonelik = (byKey.get("abonelik") as Record<string, number> | undefined) ?? {};
  const paketler = (byKey.get("kredi_paketleri") as { adet: number; fiyat_try: number }[] | undefined) ?? [];
  const kurallar = (byKey.get("kredi_kurallari") as Record<string, number> | undefined) ?? {};

  return (
    <div className="max-w-xl">
      <Link href="/dashboard/karpanel" className="text-sm text-foreground/50 hover:text-foreground">← Kârdayım</Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">Kârdayım ayarları</h1>
      <p className="mt-1 text-sm text-foreground/60">
        Fiyatlar ve kurallar burada değişir, uygulama ve kredi yükleme anında buradan okur.
      </p>
      <div className="mt-6 rounded-lg border border-black/10 p-5">
        <SettingsForm abonelik={abonelik} paketler={paketler} kurallar={kurallar} />
      </div>
    </div>
  );
}
