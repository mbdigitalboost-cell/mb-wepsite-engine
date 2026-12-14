"use client";

import { useActionState } from "react";
import type { ActionState } from "./actions";

export function UploadForm({ action }: { action: (prev: ActionState, formData: FormData) => Promise<ActionState> }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="mt-4 flex flex-wrap items-center gap-3">
      <input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple className="text-sm" />
      <button type="submit" disabled={pending} className="rounded-md bg-foreground px-3 py-1.5 text-sm text-background disabled:opacity-60">
        {pending ? "Yükleniyor…" : "Fotoğraf yükle"}
      </button>
      {state.error && <span className="text-sm text-red-600">{state.error}</span>}
      {state.ok && <span className="text-sm text-emerald-700">{state.ok}</span>}
    </form>
  );
}

export function ImportButton({ action }: { action: () => Promise<ActionState> }) {
  const [state, formAction, pending] = useActionState(async () => action(), {} as ActionState);
  return (
    <form action={formAction} className="flex items-center gap-3">
      <button type="submit" disabled={pending} className="rounded-md border border-black/20 px-3 py-1.5 text-sm disabled:opacity-60">
        {pending ? "Aktarılıyor…" : "Koddaki ilanları içe aktar"}
      </button>
      {state.error && <span className="text-sm text-red-600">{state.error}</span>}
      {state.ok && <span className="text-sm text-emerald-700">{state.ok}</span>}
    </form>
  );
}

export function RotateCodeButton({ action }: { action: () => Promise<ActionState> }) {
  const [state, formAction, pending] = useActionState(async () => action(), {} as ActionState);
  return (
    <form action={formAction} className="flex items-center gap-3">
      <button type="submit" disabled={pending} className="rounded-md bg-foreground px-3 py-1.5 text-sm text-background disabled:opacity-60">
        {pending ? "Yenileniyor…" : "Kodu yenile"}
      </button>
      {state.error && <span className="text-sm text-red-600">{state.error}</span>}
      {state.ok && <span className="text-sm font-medium text-emerald-700">{state.ok}</span>}
    </form>
  );
}
