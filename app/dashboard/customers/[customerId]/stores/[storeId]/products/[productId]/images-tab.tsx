import Image from "next/image";
import { requireStoreAccess } from "@/lib/auth/require-store-access";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { getProductImageSignedUrl } from "@/lib/commerce/get-product-image-signed-url";
import {
  createProductImageAction,
  updateProductImageAction,
  setPrimaryImageAction,
  deleteProductImageAction,
} from "./images/actions";
import { ProductImageForm, type ProductImageOptionChoice } from "./images/image-form";

interface ProductImageRow {
  id: string;
  storage_path: string;
  alt_text: string | null;
  sort_order: number;
  is_primary: boolean;
  option_value_id: string | null;
}

/**
 * FAZ 2C-1C — `product-images` is a PRIVATE bucket, so there is no public
 * URL to render directly; each row gets its own signed URL (1h TTL, see
 * getProductImageSignedUrl). A signing failure NEVER touches the
 * `product_images` row itself — it only swaps the thumbnail for a small
 * "önizleme yüklenemedi" placeholder, isolated in its own async
 * component so one broken preview can't affect the rest of the list or
 * the row's own edit/delete/set-primary controls. Unchanged from the
 * original images/page.tsx.
 */
async function ImagePreview({ storagePath, altText }: { storagePath: string; altText: string }) {
  const result = await getProductImageSignedUrl(storagePath);

  if (!result.url) {
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-[var(--admin-border)] bg-[var(--admin-border-soft)] text-center text-[10px] text-[var(--admin-muted)]">
        Önizleme yüklenemedi
      </div>
    );
  }

  return (
    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md border border-[var(--admin-border)] bg-[var(--admin-border-soft)]">
      {/* unoptimized — a signed URL is single-use-ish/short-lived and not on next.config.ts's remotePatterns allowlist. */}
      <Image src={result.url} alt={altText} fill unoptimized sizes="64px" className="object-cover" />
    </div>
  );
}

/**
 * Moved verbatim from images/page.tsx (single-screen tabbed product
 * form unification) into the product page's "Görseller" tab — same
 * queries, same actions, same form component, no logic changes. Only
 * the standalone route's own chrome (back link, `<h1>Görseller</h1>`,
 * the notFound() product lookup) was dropped: the outer unified page
 * already resolved and gated the product once, and the tab bar itself
 * now labels this section.
 */
export async function ImagesTab({
  customerId,
  storeId,
  productId,
}: {
  customerId: string;
  storeId: string;
  productId: string;
}) {
  await requireStoreAccess(storeId, customerId);

  const supabase = await createSupabaseServerClient();
  const [{ data: images }, { data: groups }] = await Promise.all([
    supabase
      .from("product_images")
      .select("id, storage_path, alt_text, sort_order, is_primary, option_value_id")
      .eq("product_id", productId)
      .eq("store_id", storeId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("option_groups")
      .select("id, name, sort_order")
      .eq("product_id", productId)
      .eq("store_id", storeId)
      .order("sort_order", { ascending: true }),
  ]);

  // Vitrin V4 A.3 — "Grup: Değer" seçenekleri (ürünün kendi seçenek grupları).
  const groupList = groups ?? [];
  const { data: values } = groupList.length
    ? await supabase
        .from("option_values")
        .select("id, option_group_id, value, sort_order")
        .eq("store_id", storeId)
        .in(
          "option_group_id",
          groupList.map((group) => group.id),
        )
        .order("sort_order", { ascending: true })
    : { data: [] as Array<{ id: string; option_group_id: string; value: string; sort_order: number }> };
  const optionChoices: ProductImageOptionChoice[] = groupList.flatMap((group) =>
    (values ?? [])
      .filter((value) => value.option_group_id === group.id)
      .map((value) => ({ id: value.id, label: `${group.name}: ${value.value}` })),
  );
  const choiceLabelById = new Map(optionChoices.map((choice) => [choice.id, choice.label]));

  const rows = (images ?? []) as ProductImageRow[];
  const createAction = createProductImageAction.bind(null, customerId, storeId, productId);

  return (
    <div>
      <div className="rounded-lg border border-[var(--admin-border)] p-4">
        {rows.length === 0 ? (
          <p className="text-sm text-[var(--admin-muted)]">Henüz görsel yok.</p>
        ) : (
          <ul className="divide-y divide-[var(--admin-border-soft)]">
            {rows.map((image, index) => {
              const updateAction = updateProductImageAction.bind(null, customerId, storeId, productId, image.id);
              const setPrimary = setPrimaryImageAction.bind(null, customerId, storeId, productId, image.id);
              const deleteAction = deleteProductImageAction.bind(null, customerId, storeId, productId, image.id);

              return (
                <li key={image.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                  <div className="flex flex-1 min-w-[220px] items-start gap-3">
                    <ImagePreview storagePath={image.storage_path} altText={image.alt_text ?? ""} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[var(--admin-text)]">
                        {image.alt_text?.trim() || `Görsel ${index + 1}`}{" "}
                        {image.is_primary ? <Badge variant="solid">Birincil</Badge> : null}
                      </p>
                      <p className="text-xs text-[var(--admin-muted)]">
                        Sıra: {image.sort_order}
                        {optionChoices.length > 0
                          ? ` · Seçenek: ${image.option_value_id ? (choiceLabelById.get(image.option_value_id) ?? "—") : "Genel (hepsi)"}`
                          : null}
                      </p>

                      <details className="mt-1">
                        <summary className="cursor-pointer list-none text-xs text-[var(--admin-muted)] underline-offset-2 hover:text-[var(--admin-text)] hover:underline">
                          Düzenle
                        </summary>
                        <div className="mt-2 max-w-md rounded-md border border-[var(--admin-border)] p-3">
                          <ProductImageForm
                            mode="edit"
                            initialValues={{
                              storagePath: image.storage_path,
                              altText: image.alt_text ?? "",
                              sortOrder: image.sort_order,
                              optionValueId: image.option_value_id ?? "",
                            }}
                            optionChoices={optionChoices}
                            action={updateAction}
                            submitLabel="Değişiklikleri Kaydet"
                          />
                        </div>
                      </details>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {!image.is_primary ? (
                      <form action={setPrimary}>
                        <button
                          type="submit"
                          className="rounded px-2 py-1 text-xs text-[var(--admin-muted)] underline-offset-2 hover:text-[var(--admin-text)] hover:underline"
                        >
                          Birincil Yap
                        </button>
                      </form>
                    ) : null}
                    <form action={deleteAction}>
                      <button
                        type="submit"
                        className="rounded px-2 py-1 text-xs text-[#991b1b] underline-offset-2 hover:underline"
                      >
                        Sil
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4 border-t border-[var(--admin-border)] pt-4">
          <h2 className="text-sm font-semibold tracking-tight">Yeni Görsel</h2>
          <div className="mt-3">
            <ProductImageForm
              mode="create"
              showIsPrimary
              action={createAction}
              submitLabel="+ Görsel Ekle"
              optionChoices={optionChoices}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
