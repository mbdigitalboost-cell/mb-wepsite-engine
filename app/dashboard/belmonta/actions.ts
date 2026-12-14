"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { logAuditEvent } from "@/lib/auth/audit-log";
import {
  createBelmontaAdminClient,
  generateGizliCode,
  GIZLI_BUCKET,
  GIZLI_CODE_KEY,
  PUBLIC_BUCKET,
  slugify,
} from "./belmonta-db";
import seed from "./seed-data.json";

/** Sitenin önbelleğini yenilemek için: ilan değişince site bir sonraki istekte güncel veriyi okur (site tarafında kısa revalidate). */
function touch() {
  revalidatePath("/dashboard/belmonta", "layout");
}

const lines = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

const clean = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
};

export interface ActionState {
  error?: string;
  ok?: string;
}

/** Tek seferlik: koddaki mevcut ilanları veritabanına aktarır (var olan slug atlanır; tekrar basmak zararsızdır). */
export async function importExistingAction(): Promise<ActionState> {
  const { user } = await requireAdmin();
  const db = createBelmontaAdminClient();
  let added = 0;
  for (const row of seed as Array<Record<string, unknown> & { slug: string; gallery_count: number }>) {
    const { gallery_count, ...fields } = row;
    const { data: exists } = await db.from("belmonta_listings").select("id").eq("slug", fields.slug).maybeSingle();
    if (exists) continue;
    const { data: ins, error } = await db.from("belmonta_listings").insert(fields).select("id").single();
    if (error || !ins) return { error: `${fields.slug}: ${error?.message ?? "eklenemedi"}` };
    const base = fields.hidden ? `gizli-foto/${fields.slug}` : `ilan/${fields.slug}`;
    const photos = [
      { listing_id: ins.id, is_cover: true, position: 0, source: "legacy", path: fields.hidden ? `${base}/cover` : base },
      ...Array.from({ length: gallery_count }, (_, i) => ({
        listing_id: ins.id,
        is_cover: false,
        position: i + 1,
        source: "legacy",
        path: `${base}/${String(i + 1).padStart(2, "0")}`,
      })),
    ];
    const { error: pErr } = await db.from("belmonta_listing_photos").insert(photos);
    if (pErr) return { error: `${fields.slug} foto: ${pErr.message}` };
    added += 1;
  }
  // Portföy no sayacı en az BLM-050'den başlar; aktarılan en büyük numaranın üstünde olmalı.
  await logAuditEvent({ userId: user.id, customerId: null, action: "belmonta.import", entityType: "belmonta", entityId: "listings", metadata: { added } });
  touch();
  return { ok: `${added} ilan aktarıldı.` };
}

async function nextPortfolioNo(db: ReturnType<typeof createBelmontaAdminClient>): Promise<string> {
  const { data } = await db.from("belmonta_listings").select("portfolio_no");
  const max = (data ?? []).reduce((m, r) => Math.max(m, Number(String(r.portfolio_no).replace(/\D/g, "")) || 0), 49);
  return `BLM-${String(max + 1).padStart(3, "0")}`;
}

function readListing(formData: FormData) {
  const title = clean(formData.get("title"));
  const district = clean(formData.get("district"));
  if (!title || !district) return { error: "Başlık ve bölge zorunlu." } as const;
  const status = formData.get("status") === "kiralik" ? "kiralik" : "satilik";
  const enTitle = clean(formData.get("en_title"));
  const en = enTitle
    ? {
        title: enTitle,
        tag: clean(formData.get("en_tag")) ?? undefined,
        specs: lines(formData.get("en_specs")),
        intro: clean(formData.get("en_intro")) ?? undefined,
        highlights: lines(formData.get("en_highlights")),
      }
    : null;
  return {
    value: {
      title,
      district,
      status,
      tag: clean(formData.get("tag")) ?? "Villa",
      specs: lines(formData.get("specs")),
      description: lines(formData.get("description")),
      features: lines(formData.get("features")),
      ilan_no: clean(formData.get("ilan_no")),
      sahibinden_url: clean(formData.get("sahibinden_url")),
      note: clean(formData.get("note")),
      en,
      hidden: formData.get("hidden") === "on",
      published: formData.get("published") === "on",
      updated_at: new Date().toISOString(),
    },
  } as const;
}

export async function createListingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireAdmin();
  const parsed = readListing(formData);
  if ("error" in parsed) return { error: parsed.error };
  const db = createBelmontaAdminClient();
  const slug = slugify(clean(formData.get("slug")) ?? parsed.value.title);
  if (!slug) return { error: "Geçerli bir adres (slug) üretilemedi." };
  const portfolio_no = await nextPortfolioNo(db);
  const { data: maxRow } = await db.from("belmonta_listings").select("sort_order").order("sort_order", { ascending: false }).limit(1);
  const { data, error } = await db
    .from("belmonta_listings")
    .insert({ ...parsed.value, slug, portfolio_no, sort_order: (maxRow?.[0]?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error || !data) {
    return { error: error?.code === "23505" ? "Bu adres (slug) zaten kullanımda." : `Kaydedilemedi: ${error?.message}` };
  }
  await logAuditEvent({ userId: user.id, customerId: null, action: "belmonta.listing.create", entityType: "belmonta_listing", entityId: data.id, metadata: { portfolio_no, slug } });
  touch();
  redirect(`/dashboard/belmonta/${data.id}`);
}

export async function updateListingAction(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireAdmin();
  const parsed = readListing(formData);
  if ("error" in parsed) return { error: parsed.error };
  const db = createBelmontaAdminClient();
  const { error } = await db.from("belmonta_listings").update(parsed.value).eq("id", id);
  if (error) return { error: `Kaydedilemedi: ${error.message}` };
  await logAuditEvent({ userId: user.id, customerId: null, action: "belmonta.listing.update", entityType: "belmonta_listing", entityId: id, metadata: {} });
  touch();
  return { ok: "Kaydedildi. Site kısa süre içinde güncellenir." };
}

export async function deleteListingAction(id: string): Promise<void> {
  const { user } = await requireAdmin();
  const db = createBelmontaAdminClient();
  // Portföy numarası kalıcıdır: ilan silinse de sayaç geri dönmez (numara hesabı mevcut en büyükten + silinenler için ayrı kayıt gerekmez; yayından kaldırmak için "Yayında" kapatılır).
  // Güvenlik için silme yerine yayından kaldırılır.
  await db.from("belmonta_listings").update({ published: false, updated_at: new Date().toISOString() }).eq("id", id);
  await logAuditEvent({ userId: user.id, customerId: null, action: "belmonta.listing.unpublish", entityType: "belmonta_listing", entityId: id, metadata: {} });
  touch();
  redirect("/dashboard/belmonta/ilanlar");
}

export async function uploadPhotosAction(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const db = createBelmontaAdminClient();
  const { data: listing } = await db.from("belmonta_listings").select("id, slug, hidden").eq("id", id).single();
  if (!listing) return { error: "İlan bulunamadı." };
  const files = formData.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { error: "Fotoğraf seçilmedi." };
  const bucket = listing.hidden ? GIZLI_BUCKET : PUBLIC_BUCKET;
  const { data: existing } = await db.from("belmonta_listing_photos").select("position, is_cover").eq("listing_id", id);
  let pos = (existing ?? []).reduce((m, p) => Math.max(m, p.position), 0);
  const hasCover = (existing ?? []).some((p) => p.is_cover);
  let n = 0;
  for (const file of files) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return { error: `${file.name}: yalnız JPG, PNG veya WebP.` };
    if (file.size > 8 * 1024 * 1024) return { error: `${file.name}: 8 MB'tan büyük.` };
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${listing.slug}/${crypto.randomUUID()}.${ext}`;
    const { error } = await db.storage.from(bucket).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    if (error) return { error: `${file.name}: ${error.message}` };
    const makeCover = !hasCover && n === 0;
    pos = makeCover ? 0 : pos + 1;
    const { error: insErr } = await db
      .from("belmonta_listing_photos")
      .insert({ listing_id: id, is_cover: makeCover, position: pos, source: "storage", path });
    if (insErr) return { error: insErr.message };
    n += 1;
  }
  touch();
  return { ok: `${n} fotoğraf yüklendi.` };
}

export async function setCoverAction(listingId: string, photoId: string): Promise<void> {
  await requireAdmin();
  const db = createBelmontaAdminClient();
  await db.from("belmonta_listing_photos").update({ is_cover: false }).eq("listing_id", listingId);
  await db.from("belmonta_listing_photos").update({ is_cover: true }).eq("id", photoId).eq("listing_id", listingId);
  touch();
  revalidatePath(`/dashboard/belmonta/${listingId}`);
}

export async function deletePhotoAction(listingId: string, photoId: string): Promise<void> {
  await requireAdmin();
  const db = createBelmontaAdminClient();
  const { data: p } = await db.from("belmonta_listing_photos").select("id, source, path, is_cover").eq("id", photoId).eq("listing_id", listingId).single();
  if (!p) return;
  if (p.source === "storage") {
    const { data: l } = await db.from("belmonta_listings").select("hidden").eq("id", listingId).single();
    await db.storage.from(l?.hidden ? GIZLI_BUCKET : PUBLIC_BUCKET).remove([p.path]);
  }
  await db.from("belmonta_listing_photos").delete().eq("id", photoId);
  touch();
  revalidatePath(`/dashboard/belmonta/${listingId}`);
}

export async function rotateGizliCodeAction(): Promise<ActionState> {
  const { user } = await requireAdmin();
  const db = createBelmontaAdminClient();
  const code = generateGizliCode();
  const { error } = await db
    .from("belmonta_settings")
    .upsert({ key: GIZLI_CODE_KEY, value: code, updated_at: new Date().toISOString() });
  if (error) return { error: error.message };
  await logAuditEvent({ userId: user.id, customerId: null, action: "belmonta.gizli_code.rotate", entityType: "belmonta", entityId: GIZLI_CODE_KEY, metadata: {} });
  touch();
  return { ok: `Yeni kod: ${code}` };
}
