"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/lib/utils/input-classes";
import { initialPatternFormState, type PatternFormState } from "./form-state";

type PatternAction = (prevState: PatternFormState, formData: FormData) => Promise<PatternFormState>;

/** Yeni desen: ad + görsel (JPEG/PNG/WebP/GIF, en fazla 2 MB). Küçük görsel olarak aynı görsel kullanılır. */
export function NewPatternForm({ action }: { action: PatternAction }) {
  const [state, formAction, pending] = useActionState(action, initialPatternFormState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.savedAt) formRef.current?.reset();
  }, [state.savedAt]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-wrap items-end gap-3">
      <div className="min-w-[200px] flex-1">
        <label htmlFor="new-pattern-name" className="text-xs font-medium text-foreground/70">
          Desen adı
        </label>
        <input id="new-pattern-name" name="name" type="text" required maxLength={80} placeholder="Kamuflaj" className={inputClasses} />
      </div>
      <div>
        <label htmlFor="new-pattern-file" className="text-xs font-medium text-foreground/70">
          Görsel
        </label>
        <input id="new-pattern-file" name="imageFile" type="file" required accept="image/jpeg,image/png,image/webp,image/gif" className="block text-xs text-foreground/70" />
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Yükleniyor..." : "+ Desen ekle"}
      </Button>
      {state.error ? (
        <p role="alert" className="w-full text-xs text-red-600">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

/** Ad + sıra düzenleme. */
export function EditPatternForm({ name, sortOrder, action }: { name: string; sortOrder: number; action: PatternAction }) {
  const [state, formAction, pending] = useActionState(action, initialPatternFormState);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <div className="min-w-[160px] flex-1">
        <label className="sr-only">Desen adı</label>
        <input name="name" type="text" required maxLength={80} defaultValue={name} aria-label="Desen adı" className={inputClasses} />
      </div>
      <div className="w-20">
        <input name="sortOrder" type="number" min={0} max={9999} defaultValue={sortOrder} aria-label="Sıra" className={inputClasses} />
      </div>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "..." : "Kaydet"}
      </Button>
      {state.error ? (
        <p role="alert" className="w-full text-xs text-red-600">
          {state.error}
        </p>
      ) : state.savedAt ? (
        <p className="w-full text-xs text-emerald-700">Kaydedildi.</p>
      ) : null}
    </form>
  );
}
