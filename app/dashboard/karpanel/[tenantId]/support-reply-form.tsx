"use client";

import { useActionState, useId } from "react";
import { useFormStatus } from "react-dom";
import { replySupportRequestAction } from "../actions";
import { initialSimpleFormState } from "../form-state";

/** [panel] Destek talebine cevap formu. */

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50"
    >
      {pending ? "Kaydediliyor…" : "Cevapla"}
    </button>
  );
}

export function SupportReplyForm({ requestId, adminReply, status }: { requestId: string; adminReply: string; status: string }) {
  const [state, formAction] = useActionState(replySupportRequestAction, initialSimpleFormState);
  const id = useId();
  return (
    <form action={formAction} className="mt-3 grid gap-2">
      <input type="hidden" name="requestId" value={requestId} />
      <textarea
        id={`${id}-reply`}
        name="adminReply"
        defaultValue={adminReply}
        maxLength={2000}
        rows={2}
        placeholder="Cevabın (müşteri panelinde görünür)…"
        className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap items-center gap-2">
        <select name="status" defaultValue={status === "open" ? "answered" : status} className="rounded-lg border border-black/15 px-3 py-2 text-sm">
          <option value="open">Bekliyor</option>
          <option value="answered">Cevaplandı</option>
          <option value="closed">Kapandı</option>
        </select>
        <SubmitButton />
        {state.error ? <span className="text-sm text-red-600">{state.error}</span> : null}
        {state.success ? <span className="text-sm text-emerald-700">{state.success}</span> : null}
      </div>
    </form>
  );
}
