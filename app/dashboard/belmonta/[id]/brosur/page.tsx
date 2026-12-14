import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createBelmontaAdminClient, GIZLI_BUCKET, photoPreviewUrl, loadLegacyBase, type BelmontaListingRow, type BelmontaPhotoRow } from "../../belmonta-db";
import { PrintButton } from "./print-button";

/** Portföy numarasıyla yazdırılabilir broşür: tarayıcıdan “PDF olarak kaydet”. Fiyat yok. */
export default async function BrosurPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const db = createBelmontaAdminClient();
  const legacyBase = await loadLegacyBase(db);
  const { data } = await db.from("belmonta_listings").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const l = data as BelmontaListingRow;
  const { data: ph } = await db.from("belmonta_listing_photos").select("*").eq("listing_id", id).order("is_cover", { ascending: false }).order("position");
  const photos = (ph ?? []) as BelmontaPhotoRow[];
  const urls: string[] = [];
  for (const p of photos) {
    let signed: string | undefined;
    if (l.hidden && p.source === "storage") signed = (await db.storage.from(GIZLI_BUCKET).createSignedUrl(p.path, 3600)).data?.signedUrl;
    const u = photoPreviewUrl(p, l.hidden, signed, legacyBase);
    if (u) urls.push(u);
  }
  return (
    <div className="mx-auto max-w-3xl bg-white p-6 text-black print:p-0">
      <style>{`@media print { nav, aside, header, .no-print { display: none !important; } @page { margin: 14mm; } img { break-inside: avoid; } }`}</style>
      <div className="no-print mb-4"><PrintButton /></div>
      <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">Belmont Gayrimenkul · {l.portfolio_no}</p>
      <h1 className="mt-1 text-3xl font-semibold">{l.title}</h1>
      <p className="mt-1 text-neutral-600">{l.district} · {l.status === "satilik" ? "Satılık" : "Kiralık"}</p>
      {urls[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={urls[0]} alt="" className="mt-5 w-full rounded" />
      )}
      <ul className="mt-5 flex flex-wrap gap-2 text-sm">{l.specs.map((s) => <li key={s} className="rounded-full border px-3 py-1">{s}</li>)}</ul>
      {l.description.map((p, i) => <p key={i} className="mt-4 leading-relaxed">{p}</p>)}
      {l.features.length > 0 && <ul className="mt-5 grid grid-cols-2 gap-1 text-sm">{l.features.map((f) => <li key={f}>• {f}</li>)}</ul>}
      <div className="mt-6 grid grid-cols-2 gap-3">
        {urls.slice(1, 9).map((u) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={u} src={u} alt="" className="w-full rounded" />
        ))}
      </div>
      <p className="mt-8 border-t pt-4 text-sm text-neutral-600">Detaylar ve görüşme için WhatsApp: 0532 402 85 29 · Portföy no: {l.portfolio_no}</p>
    </div>
  );
}
