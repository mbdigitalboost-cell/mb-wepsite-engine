import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import {
  createBelmontaAdminClient,
  GIZLI_BUCKET,
  photoPreviewUrl,
  loadLegacyBase,
  type BelmontaListingRow,
  type BelmontaPhotoRow,
} from "../belmonta-db";
import { deleteListingAction, deletePhotoAction, setCoverAction, updateListingAction, uploadPhotosAction } from "../actions";
import { ListingForm } from "../listing-form";
import { UploadForm } from "../photo-tools";
import { REGION_SUGGESTIONS } from "../regions";

export default async function BelmontaListingPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const db = createBelmontaAdminClient();
  const legacyBase = await loadLegacyBase(db);
  const { data: listing } = await db.from("belmonta_listings").select("*").eq("id", id).maybeSingle();
  if (!listing) notFound();
  const l = listing as BelmontaListingRow;
  const { data: photoData } = await db
    .from("belmonta_listing_photos")
    .select("*")
    .eq("listing_id", id)
    .order("is_cover", { ascending: false })
    .order("position");
  const photos = (photoData ?? []) as BelmontaPhotoRow[];

  const signed = new Map<string, string>();
  if (l.hidden) {
    for (const p of photos.filter((x) => x.source === "storage")) {
      const { data } = await db.storage.from(GIZLI_BUCKET).createSignedUrl(p.path, 3600);
      if (data?.signedUrl) signed.set(p.id, data.signedUrl);
    }
  }
  const site = "https://www.belmontluxuryrealestate.com";
  const siteLink = l.hidden ? null : `${site}/ilan/${l.slug}`;

  return (
    <div>
      <Link href="/dashboard/belmonta/ilanlar" className="text-sm text-foreground/60 underline">← İlanlar</Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">
          <span className="font-mono text-sm text-foreground/50">{l.portfolio_no}</span> {l.title}
        </h1>
        <div className="flex gap-3 text-sm">
          <Link href={`/dashboard/belmonta/${id}/brosur`} target="_blank" className="underline">PDF broşür</Link>
          {siteLink && <a href={siteLink} target="_blank" rel="noreferrer" className="underline">Sitede gör</a>}
        </div>
      </div>

      <ListingForm action={updateListingAction.bind(null, id)} listing={l} regions={REGION_SUGGESTIONS} />

      <h2 className="mt-10 text-lg font-semibold">Fotoğraflar ({photos.length})</h2>
      <p className="mt-1 text-sm text-foreground/60">Kapak, evin dışarıdan tamamını gösteren fotoğraf olmalı. “Kapak yap” ile seçin.</p>
      <UploadForm action={uploadPhotosAction.bind(null, id)} />
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {photos.map((p) => {
          const url = photoPreviewUrl(p, l.hidden, signed.get(p.id), legacyBase);
          return (
            <li key={p.id} className="rounded-lg border border-black/10 p-2 text-xs">
              <div className="aspect-[4/3] overflow-hidden rounded bg-black/5">
                {url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-full items-center justify-center p-2 text-center text-foreground/40">Gizli eski foto: önizleme yok</div>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                {p.is_cover ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900">Kapak</span>
                ) : (
                  <form action={setCoverAction.bind(null, id, p.id)}><button className="underline">Kapak yap</button></form>
                )}
                {p.source === "storage" && (
                  <form action={deletePhotoAction.bind(null, id, p.id)}><button className="text-red-600 underline">Sil</button></form>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-10 border-t border-black/10 pt-6">
        <form action={deleteListingAction.bind(null, id)}>
          <button className="text-sm text-red-600 underline">İlanı yayından kaldır</button>
        </form>
        <p className="mt-1 text-xs text-foreground/50">Silinmez; portföy numarası kalıcı kalır. Dilediğinizde “Yayında” kutusunu açarak geri alabilirsiniz.</p>
      </div>
    </div>
  );
}
