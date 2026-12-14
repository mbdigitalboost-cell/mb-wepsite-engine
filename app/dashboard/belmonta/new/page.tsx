import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createListingAction } from "../actions";
import { ListingForm } from "../listing-form";
import { REGION_SUGGESTIONS } from "../regions";

export default async function NewBelmontaListingPage() {
  await requireAdmin();
  return (
    <div>
      <Link href="/dashboard/belmonta/ilanlar" className="text-sm text-foreground/60 underline">← İlanlar</Link>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">Yeni ilan</h1>
      <p className="mt-1 text-sm text-foreground/60">Portföy numarası otomatik verilir. Fotoğraflar ilan oluşturulunca yüklenir. Fiyat girilmez.</p>
      <ListingForm action={createListingAction} regions={REGION_SUGGESTIONS} />
    </div>
  );
}
