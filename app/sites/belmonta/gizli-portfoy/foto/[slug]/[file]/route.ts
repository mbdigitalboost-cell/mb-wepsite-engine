import { readFile } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";

import { GIZLI_LISTINGS } from "@/lib/sites/belmonta/gizli-ilanlar";
import { GIZLI_COOKIE, isUnlocked } from "@/lib/sites/belmonta/gizli-portfoy";

/* [belmonta] Gizli portföy fotoğrafı — yalnız doğru kod çerezi varsa sunulur.
   Dosyalar public/ DIŞINDA (lib/sites/belmonta/gizli-foto/) olduğundan adres tahmin edilse de çerezsiz açılmaz. */

export const dynamic = "force-dynamic";

const NOT_FOUND = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; file: string }> }) {
  const { slug, file } = await params;
  if (!isUnlocked((await cookies()).get(GIZLI_COOKIE)?.value)) return NOT_FOUND();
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
