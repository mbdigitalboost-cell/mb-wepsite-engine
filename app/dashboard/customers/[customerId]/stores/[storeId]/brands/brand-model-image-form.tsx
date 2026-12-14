"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { initialBrandModelImageFormState, type BrandModelImageFormState } from "./form-state";

/**
 * Silahını Seç model kartı görseli (migration 0079). Logo formuyla aynı
 * desen. Görsel yoksa vitrin, bu modeli içeren ilk aktif ürünün birincil
 * görselini kullanır; "Kaldır" bu otomatik görsele geri döndürür.
 */
export function BrandModelImageForm({
  modelName,
  currentImageUrl,
  uploadAction,
  clearAction,
}: {
  modelName: string;
  currentImageUrl: string | null;
  uploadAction: (prevState: BrandModelImageFormState, formData: FormData) => Promise<BrandModelImageFormState>;
  clearAction: () => Promise<void>;
}) {
  const [state, formAction, pending] = useActionState(uploadAction, initialBrandModelImageFormState);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {currentImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- store-branding public bucket URL (logo ile aynı desen), küçük admin önizlemesi.
        <img src={currentImageUrl} alt={modelName} className="h-10 w-10 rounded-md border border-black/10 object-cover" />
      ) : (
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-dashed border-black/15 text-center text-[9px] leading-tight text-foreground/40"
          title="Görsel yok: vitrin bu modeli içeren ilk ürünün görselini gösterir"
        >
          Oto
        </div>
      )}
      <span className="w-24 truncate text-xs font-medium text-foreground">{modelName}</span>
      <form action={formAction} className="flex flex-wrap items-center gap-2">
        <input
          type="file"
          name="modelImageFile"
          accept="image/jpeg,image/png,image/webp,image/gif"
          aria-label={`${modelName} model görseli seç`}
          className="max-w-[180px] text-xs text-foreground/70"
        />
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? "Yükleniyor..." : "Görsel Yükle"}
        </Button>
      </form>
      {currentImageUrl ? (
        <form action={clearAction}>
          <button type="submit" className="text-xs text-foreground/50 underline-offset-2 hover:text-red-600 hover:underline">
            Kaldır
          </button>
        </form>
      ) : null}
      {state.error ? (
        <p role="alert" className="w-full text-xs text-red-600">
          {state.error}
        </p>
      ) : null}
    </div>
  );
}
