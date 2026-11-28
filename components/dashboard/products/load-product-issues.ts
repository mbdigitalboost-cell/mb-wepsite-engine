import "server-only";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { productIssues, type ProductIssue } from "./product-checks";

type ServerSupabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/**
 * Admin Yenileme Faz 4 — mağazanın "eksik bilgili" ürünleri (Faz 3 kuralları:
 * `productIssues`). Ürünler listesi ve mağaza ana sayfası AYNI hesabı kullansın
 * diye tek yerde: mağazanın bütün ürünleri (hafif kolonlar) + görsel bağları.
 *
 * Çağıranın oturum istemcisiyle çalışır (RLS geçerli); iki sorgu da `store_id`
 * ile süzülür. Okunamayan veri boş sonuç verir, hata fırlatmaz.
 */
export async function loadProductIssues(supabase: ServerSupabase, storeId: string): Promise<Map<string, ProductIssue[]>> {
  const [{ data: checkRows }, { data: imageLinks }] = await Promise.all([
    supabase.from("products").select("id, description, short_description, barcode, price").eq("store_id", storeId),
    supabase.from("product_images").select("product_id").eq("store_id", storeId),
  ]);

  const imageCountByProduct = new Map<string, number>();
  for (const link of imageLinks ?? []) imageCountByProduct.set(link.product_id, (imageCountByProduct.get(link.product_id) ?? 0) + 1);

  const issuesByProduct = new Map<string, ProductIssue[]>();
  for (const row of checkRows ?? []) {
    const issues = productIssues({
      imageCount: imageCountByProduct.get(row.id) ?? 0,
      description: row.description,
      shortDescription: row.short_description,
      barcode: row.barcode,
      price: Number(row.price),
    });
    if (issues.length > 0) issuesByProduct.set(row.id, issues);
  }
  return issuesByProduct;
}
