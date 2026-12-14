import { getStoreBySlug } from "@/lib/commerce/public/store";
import { readPublicProductImage } from "@/lib/commerce/public/products";

/**
 * Vitrin V4 B.1 — KALICI ÜRÜN GÖRSELİ. Temiz adres: /gorsel/urun/<imageId>/<dosya-adı>
 * (lib/commerce/product-image-path.ts).
 *
 * - Yalnız bu mağazanın, yalnız YAYINDAKİ ürününün görseli; aksi hâlde 404.
 *   Satır anon/RLS + store_id ile okunur, depodan service-role ile indirilir
 *   (readPublicProductImage) — dışarıdan gelen bir depo yolu asla okunmaz.
 * - Görsel kimliği değişmez (yeni yükleme = yeni satır), bu yüzden yanıt bir
 *   yıl, immutable önbelleğe alınır; Vercel CDN ikinci istekten itibaren
 *   fonksiyonu çağırmadan sunar (x-vercel-cache: HIT).
 * - Dosya adı yalnız okunabilirlik içindir, doğrulanmaz.
 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function notFound(): Response {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } });
}

export async function GET(_request: Request, { params }: { params: Promise<{ storeSlug: string; imageId: string; fileName: string }> }) {
  const { storeSlug, imageId } = await params;
  if (!UUID_PATTERN.test(imageId)) return notFound();

  const store = await getStoreBySlug(storeSlug);
  if (!store) return notFound();

  const image = await readPublicProductImage(store.id, imageId);
  if (!image) return notFound();

  return new Response(image.body, {
    status: 200,
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
