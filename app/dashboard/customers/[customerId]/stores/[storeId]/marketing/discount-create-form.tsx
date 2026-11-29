"use client";

import { useState } from "react";
import Link from "next/link";
import type { RecipientFormFields } from "@/components/dashboard/marketing/discounts-view";
import { adminButtonClasses, adminFieldClasses } from "@/components/dashboard/ui/button-classes";
import { DiscountValueFields } from "../subscribers/discount-value-fields";
import { DiscountMinOrderField } from "../subscribers/discount-min-order-field";

export interface RecipientOption {
  value: string;
  fields: RecipientFormFields;
  label: string;
}

const FIELD = `${adminFieldClasses} w-full`;
const LABEL = "mb-1 block text-[var(--admin-muted)]";

/**
 * Pazarlama > "İndirim oluştur" formu. Alıcı tek bir seçimle belirlenir;
 * seçeneğin değeri abone satırının anahtarıdır, gizli alanlar sunucuda kurulan
 * seçeneğin `fields` değerinden gelir. Alan adları Müşteriler sayfasındaki
 * satır içi formla aynıdır, işlem de aynıdır (createDiscountAction).
 */
export function DiscountCreateForm({
  action,
  recipients,
  returnTo,
  cancelHref,
}: {
  action: (formData: FormData) => void | Promise<void>;
  recipients: RecipientOption[];
  returnTo: string;
  cancelHref: string;
}) {
  const [recipient, setRecipient] = useState("");
  const [discountType, setDiscountType] = useState<"code" | "auto">("code");

  const fields = recipients.find((option) => option.value === recipient)?.fields ?? null;
  const isGuest = fields?.targetKind === "guest";
  const effectiveType = isGuest ? "code" : discountType;

  return (
    <form action={action} className="grid max-w-2xl gap-3 text-sm">
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="targetKind" value={fields?.targetKind ?? ""} />
      <input type="hidden" name="storeCustomerId" value={fields?.storeCustomerId ?? ""} />
      <input type="hidden" name="guestEmail" value={fields?.guestEmail ?? ""} />
      <input type="hidden" name="guestPhone" value={fields?.guestPhone ?? ""} />

      <div>
        <label htmlFor="discount-recipient" className={LABEL}>
          Alıcı
        </label>
        <select id="discount-recipient" value={recipient} onChange={(e) => setRecipient(e.target.value)} required className={FIELD}>
          <option value="">Alıcı seçin</option>
          {recipients.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <select
            name="discountType"
            value={effectiveType}
            onChange={(e) => setDiscountType(e.target.value as "code" | "auto")}
            aria-label="İndirim türü"
            className={FIELD}
          >
            <option value="code">Kod tipi</option>
            <option value="auto" disabled={isGuest}>
              Otomatik
            </option>
          </select>
        </div>
        <DiscountValueFields />
      </div>
      {isGuest ? <p className="text-xs text-[var(--admin-muted)]">Otomatik indirim yalnız kayıtlı üyeye tanımlanabilir.</p> : null}

      <input name="code" type="text" placeholder="Kod (boş bırakılırsa otomatik üretilir)" className={FIELD} />

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="maxUsesPreset-new" className={LABEL}>
            Kullanım Sınırı
          </label>
          <select id="maxUsesPreset-new" name="maxUsesPreset" defaultValue="unlimited" className={FIELD}>
            <option value="unlimited">Sınırsız</option>
            <option value="1">1 kez</option>
            <option value="2">2 kez</option>
          </select>
        </div>
        <div>
          <label htmlFor="maxUsesCustom-new" className={LABEL}>
            veya özel sayı
          </label>
          <input id="maxUsesCustom-new" name="maxUsesCustom" type="number" min="1" step="1" placeholder="Örn. 10" className={FIELD} />
        </div>
      </div>

      <div>
        <label className={LABEL}>Minimum Sepet Tutarı</label>
        <DiscountMinOrderField />
      </div>

      <div>
        <label htmlFor="expiresAt-new" className={LABEL}>
          Son geçerlilik tarihi (opsiyonel)
        </label>
        <input id="expiresAt-new" name="expiresAt" type="date" className={FIELD} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={fields === null} className={adminButtonClasses("primary")}>
          Oluştur
        </button>
        <Link href={cancelHref} className={adminButtonClasses("secondary")}>
          İptal
        </Link>
      </div>
    </form>
  );
}
