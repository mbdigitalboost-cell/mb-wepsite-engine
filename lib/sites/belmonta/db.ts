import "server-only";

import { createClient } from "@supabase/supabase-js";
import { LISTINGS, type BelmontListing } from "./listings";
import { GIZLI_LISTINGS, gizliFotoUrl } from "./gizli-ilanlar";

/* [belmonta] İlanları panelden yönetilen veritabanından okur (migration 0076/0077).
   Siteye SERVICE ROLE konmaz: yalnız anon anahtarı. Açık ilanlar anon'a salt-okunur;
   gizli ilanlar yalnız doğru kodla SECURITY DEFINER işleviyle döner.
   Veritabanı boşsa ya da erişilemezse kodundaki statik ilanlar (listings.ts / gizli-ilanlar.ts)
   kullanılır: site hiçbir koşulda boş kalmaz. Veri 60 sn'lik önbellekle yenilenir. */

const REVALIDATE_SECONDS = 60;
const PUBLIC_BUCKET = "belmonta-public";

function client(extraHeaders?: Record<string, string>) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: extraHeaders,
      fetch: (input, init) => fetch(input, { ...init, next: { revalidate: REVALIDATE_SECONDS } }),
    },
  });
}

interface PhotoRow {
  id: string;
  is_cover: boolean;
  position: number;
  source: "legacy" | "storage";
  path: string;
}
interface ListingRow {
  portfolio_no: string;
  slug: string;
  title: string;
  district: string;
  status: "satilik" | "kiralik";
  tag: string;
  specs: string[];
  description: string[];
  features: string[];
  ilan_no: string | null;
  sahibinden_url: string | null;
  note: string | null;
  en: Partial<NonNullable<BelmontListing["en"]>> | null;
  sort_order: number;
  photos?: PhotoRow[];
}

function openPhotoUrl(p: PhotoRow): string {
  if (p.source === "storage") {
    return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PUBLIC_BUCKET}/${p.path}`;
  }
  // legacy: path "ilan/<slug>" (kapak) ya da "ilan/<slug>/NN" (galeri)
  const m = p.path.match(/^ilan\/([^/]+)(?:\/(\d+))?$/);
  if (!m) return "";
  return m[2] ? `/sites/belmonta/ilan/${m[1]}/${m[2]}.jpg` : `/sites/belmonta/ilan/${m[1]}.jpg`;
}

function gizliPhotoUrl(slug: string, p: PhotoRow): string {
  if (p.source === "storage") {
    const file = p.path.split("/").pop() ?? "";
    return gizliFotoUrl(slug, `s-${file}`);
  }
  const m = p.path.match(/\/(cover|\d+)$/);
  return gizliFotoUrl(slug, m ? m[1] : "cover");
}

function toListing(row: ListingRow, hidden: boolean): BelmontListing | null {
  const photos = [...(row.photos ?? [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.position - b.position);
  const cover = photos.find((p) => p.is_cover) ?? photos[0];
  if (!cover) return null;
  const gallery = photos.filter((p) => p !== cover);
  const url = (p: PhotoRow) => (hidden ? gizliPhotoUrl(row.slug, p) : openPhotoUrl(p));
  return {
    portfolioNo: row.portfolio_no,
    slug: row.slug,
    title: row.title,
    district: row.district,
    status: row.status,
    tag: hidden ? "Gizli Portföy" : row.tag,
    specs: row.specs,
    cover: url(cover),
    ilanNo: row.ilan_no ?? undefined,
    sahibindenUrl: row.sahibinden_url,
    description: row.description,
    features: row.features,
    note: row.note ?? undefined,
    galleryCount: gallery.length,
    photos: gallery.map(url),
    en: row.en && row.en.title && row.en.intro ? { highlights: [], specs: [], tag: row.tag, ...row.en } : undefined,
  } as BelmontListing;
}

/** Herkese açık ilanlar (yayında, gizli değil). Veritabanı boşsa statik liste. */
export async function getOpenListings(): Promise<readonly BelmontListing[]> {
  const db = client();
  if (!db) return LISTINGS;
  try {
    const { data, error } = await db
      .from("belmonta_listings")
      .select("*, photos:belmonta_listing_photos(id,is_cover,position,source,path)")
      .eq("hidden", false)
      .eq("published", true)
      .order("sort_order");
    if (error || !data || data.length === 0) return LISTINGS;
    const mapped = (data as ListingRow[]).map((r) => toListing(r, false)).filter((l): l is BelmontListing => l !== null);
    return mapped.length ? mapped : LISTINGS;
  } catch {
    return LISTINGS;
  }
}

export async function getOpenListing(slug: string): Promise<BelmontListing | undefined> {
  return (await getOpenListings()).find((l) => l.slug === slug);
}

/** Gizli ilanlar — yalnız doğru kodla. Kod yanlışsa/DB yoksa statik gizli liste (panel kodu henüz kurulmadıysa). */
export async function getGizliListings(code: string | undefined): Promise<readonly BelmontListing[]> {
  const db = client();
  if (db && code) {
    try {
      const { data, error } = await db.rpc("belmonta_gizli_listings", { p_code: code });
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = (data as ListingRow[]).map((r) => toListing(r, true)).filter((l): l is BelmontListing => l !== null);
        if (mapped.length) return mapped;
      }
    } catch {
      /* statik listeye düş */
    }
  }
  return GIZLI_LISTINGS;
}

/** Kod panelden (veritabanından) doğrulanır. */
export async function gizliCodeOk(code: string): Promise<boolean> {
  const db = client();
  if (!db || code.length < 6) return false;
  try {
    const { data, error } = await db.rpc("belmonta_gizli_code_ok", { p_code: code });
    return !error && data === true;
  } catch {
    return false;
  }
}

/** Gizli kovadaki fotoğrafı, kod başlığıyla (storage politikası) anon anahtarıyla indirir. */
export async function fetchGizliStoragePhoto(path: string, code: string): Promise<Response | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const res = await fetch(`${url}/storage/v1/object/authenticated/belmonta-gizli/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, "x-belmonta-code": code },
    cache: "no-store",
  });
  return res.ok ? res : null;
}
