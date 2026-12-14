"use client";

import { useActionState } from "react";
import type { ActionState } from "./actions";
import type { BelmontaListingRow } from "./belmonta-db";

const input = "mt-1 w-full rounded-md border border-black/15 bg-white px-3 py-2 text-sm";
const label = "block text-sm font-medium";
const hint = "mt-1 text-xs text-foreground/50";

export function ListingForm({
  action,
  listing,
  regions,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  listing?: BelmontaListingRow;
  regions: string[];
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const join = (a?: string[]) => (a ?? []).join("\n");
  return (
    <form action={formAction} className="mt-6 grid max-w-3xl gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>
          Başlık
          <input name="title" required defaultValue={listing?.title} className={input} />
        </label>
        <label className={label}>
          Bölge · Mahalle
          <input name="district" required list="bolgeler" defaultValue={listing?.district} placeholder="Ilıca · Çeşme" className={input} />
          <datalist id="bolgeler">{regions.map((r) => <option key={r} value={r} />)}</datalist>
          <span className={hint}>İlk kelime bölgeyi belirler (örn. “Ilıca · Çeşme” → Ilıca sayfasında görünür).</span>
        </label>
        {!listing && (
          <label className={label}>
            Adres (slug) — boşsa başlıktan üretilir
            <input name="slug" className={input} />
          </label>
        )}
        <label className={label}>
          Durum
          <select name="status" defaultValue={listing?.status ?? "satilik"} className={input}>
            <option value="satilik">Satılık</option>
            <option value="kiralik">Kiralık</option>
          </select>
        </label>
        <label className={label}>
          Köşe etiketi
          <input name="tag" defaultValue={listing?.tag ?? "Villa"} className={input} />
        </label>
        <label className={label}>
          Sahibinden ilan no
          <input name="ilan_no" defaultValue={listing?.ilan_no ?? ""} className={input} />
        </label>
        <label className={label}>
          Sahibinden linki (varsa)
          <input name="sahibinden_url" defaultValue={listing?.sahibinden_url ?? ""} className={input} />
        </label>
      </div>
      <label className={label}>
        Özellik etiketleri (her satıra bir tane)
        <textarea name="specs" rows={4} defaultValue={join(listing?.specs)} className={input} placeholder={"4+1\n650 m² Arsa\nÖzel Havuz"} />
        <span className={hint}>Fiyat YAZMAYIN.</span>
      </label>
      <label className={label}>
        Açıklama (her satır bir paragraf)
        <textarea name="description" rows={7} defaultValue={join(listing?.description)} className={input} />
      </label>
      <label className={label}>
        Öne çıkanlar (her satıra bir tane)
        <textarea name="features" rows={5} defaultValue={join(listing?.features)} className={input} />
      </label>
      <label className={label}>
        Not (detay sayfasında uyarı olarak görünür, isteğe bağlı)
        <input name="note" defaultValue={listing?.note ?? ""} className={input} />
      </label>
      <details className="rounded-lg border border-black/10 p-4" open={!!listing?.en}>
        <summary className="cursor-pointer text-sm font-medium">İngilizce sürüm (isteğe bağlı)</summary>
        <div className="mt-4 grid gap-4">
          <label className={label}>Title<input name="en_title" defaultValue={listing?.en?.title ?? ""} className={input} /></label>
          <label className={label}>Tag<input name="en_tag" defaultValue={listing?.en?.tag ?? ""} className={input} /></label>
          <label className={label}>Specs (one per line)<textarea name="en_specs" rows={3} defaultValue={join(listing?.en?.specs)} className={input} /></label>
          <label className={label}>Intro<textarea name="en_intro" rows={4} defaultValue={listing?.en?.intro ?? ""} className={input} /></label>
          <label className={label}>Highlights (one per line)<textarea name="en_highlights" rows={4} defaultValue={join(listing?.en?.highlights)} className={input} /></label>
        </div>
      </details>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="published" defaultChecked={listing?.published ?? true} /> Yayında
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="hidden" defaultChecked={listing?.hidden ?? false} /> Gizli portföy (yalnız kodla görünür)
        </label>
      </div>
      {listing?.hidden === false && <p className={hint}>Gizli/açık değiştirirseniz fotoğrafları yeniden yükleyin: açık ve gizli fotoğraflar ayrı depolanır.</p>}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-emerald-700">{state.ok}</p>}
      <div>
        <button type="submit" disabled={pending} className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60">
          {pending ? "Kaydediliyor…" : listing ? "Kaydet" : "İlanı oluştur"}
        </button>
      </div>
    </form>
  );
}
