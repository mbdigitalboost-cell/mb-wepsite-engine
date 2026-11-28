import { requireStoreAccess } from "@/lib/auth/require-store-access";

/**
 * Mağaza kapsamının güvenlik kapısı. URL'deki müşteri mağazanın gerçek
 * müşterisi değilse ya da kullanıcının bu mağazaya erişimi yoksa alttaki
 * hiçbir sayfa render edilmez (404) — Faz 29 kuralı; her sayfa ayrıca kendi
 * `require*` kontrolünü yapar.
 *
 * Admin Yenileme Faz 1: Faz 29'un turuncu "Müşteri · Mağaza · domain" şeridi
 * kaldırıldı. Aynı bilgi artık her sayfada üst çubuktaki değiştiricide
 * (mağaza adı + yayın sitesi) ve "Mağazayı gör" bağlantısında duruyor
 * (components/dashboard/shell). Bu layout'un görsel bir çıktısı yok;
 * yalnız erişim kontrolü kaldı.
 */
export default async function StoreScopeLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ customerId: string; storeId: string }>;
}) {
  const { customerId, storeId } = await params;
  await requireStoreAccess(storeId, customerId);

  return <>{children}</>;
}
