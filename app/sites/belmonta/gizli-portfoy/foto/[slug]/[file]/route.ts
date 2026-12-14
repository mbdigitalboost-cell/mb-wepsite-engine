import { readFile } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";

import { GIZLI_LISTINGS } from "@/lib/sites/belmonta/gizli-ilanlar";
import { GIZLI_COOKIE } from "@/lib/sites/belmonta/gizli-portfoy";
import { gizliAccess } from "@/lib/sites/belmonta/gizli-access";
import { fetchGizliStoragePhoto } from "@/lib/sites/belmonta/db";

/* [belmonta] Gizli portföy fotoğrafı — yalnız doğru kod çerezi varsa sunulur.
   Dosyalar public/ DIŞINDA (lib/sites/belmonta/gizli-foto/) olduğundan adres tahmin edilse de çerezsiz açılmaz. */

export const dynamic = "force-dynamic";

const NOT_FOUND = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; file: string }> }) {
  const { slug, file } = await params;
  const access = await gizliAccess((await cookies()).get(GIZLI_COOKIE)?.value);
  if (!access.ok) return NOT_FOUND();
  // Panelden yüklenen fotoğraf: gizli kovadan, kod başlığıyla (storage politikası) okunur.
  if (access.dbCode && /^s-[A-Za-z0-9._-]+$/.test(file) && /^[a-z0-9-]+$/.test(slug)) {
    const res = await fetchGizliStoragePhoto(`${slug}/${file.slice(2)}`, access.dbCode);
    if (!res) return NOT_FOUND();
    return new Response(res.body, {
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }
  const listing = GIZLI_LISTINGS.find((l) => l.slug === slug);
  const m = /^(cover|\d{2})$/.exec(file);
  if (!listing || !m) return NOT_FOUND();
  if (file !== "cover" && (Number(file) < 1 || Number(file) > listing.galleryCount)) return NOT_FOUND();
  try {
    const data = await readFile(path.join(process.cwd(), "lib/sites/belmonta/gizli-foto", listing.slug, `${file}.jpg`));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch {
    return NOT_FOUND();
  }
}
