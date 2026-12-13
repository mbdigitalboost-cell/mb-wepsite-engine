import Link from "next/link";
import type { ReactNode } from "react";
import { CreditCard, RotateCcw, Truck } from "lucide-react";
import { paymentMethodLabels, type PurchaseInfo } from "@/lib/commerce/purchase-info";
import { formatPrice } from "@/lib/utils/format-price";
import { storefrontDisplayClasses } from "@/lib/utils/storefront-typography";

/**
 * Vitrin V1 — ürün sayfasının sağ kolonundaki Kargo / Ödeme / İade kutuları
 * ve "Kargo ve İade" sekmesinin metni. Hook yok: hem sunucu hem istemci
 * bileşeninden render edilebilir. Veri lib/commerce/public/purchase-info.ts'ten
 * (gerçek ayarlar); bilgisi olmayan kutu hiç çıkmaz. Teslim süresi YAZILMAZ —
 * mağaza ayarlarında yok.
 */
function shippingLines(shipping: NonNullable<PurchaseInfo["shipping"]>): string[] {
  if (shipping.freeShippingThreshold === null) return [`Kargo ücreti ${formatPrice(shipping.fee)}.`];
  return [
    `${formatPrice(shipping.freeShippingThreshold)} ve üzeri siparişlerde kargo ücretsiz.`,
    `Altındaki siparişlerde kargo ücreti ${formatPrice(shipping.fee)}.`,
  ];
}

function returnsLine(returns: NonNullable<PurchaseInfo["returns"]>): string {
  return returns.withdrawalDays !== null ? `${returns.withdrawalDays} gün içinde cayma hakkı.` : "İade ve cayma koşulları yayımlanmıştır.";
}

export function PurchaseInfoBoxes({
  info,
  returnsHref,
  shippingExtra,
}: {
  info: PurchaseInfo;
  returnsHref: string;
  /** Kargo kutusunun altına (ör. sepetteki ücretsiz kargo ilerlemesi). */
  shippingExtra?: ReactNode;
}) {
  const payments = paymentMethodLabels(info.payments, formatPrice);
  const boxes: Array<{ key: string; Icon: typeof Truck; title: string; body: ReactNode }> = [];
  if (info.shipping) {
    boxes.push({
      key: "shipping",
      Icon: Truck,
      title: "Kargo",
      body: (
        <>
          {shippingLines(info.shipping).map((line) => (
            <p key={line}>{line}</p>
          ))}
          {shippingExtra}
        </>
      ),
    });
  }
  if (payments.length > 0) {
    boxes.push({
      key: "payment",
      Icon: CreditCard,
      title: "Ödeme",
      body: (
        <ul className="space-y-0.5">
          {payments.map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
      ),
    });
  }
  if (info.returns) {
    boxes.push({
      key: "returns",
      Icon: RotateCcw,
      title: "İade",
      body: (
        <p>
          {returnsLine(info.returns)}{" "}
          <Link href={returnsHref} className="font-medium text-(--store-accent-text) hover:text-(--store-accent-text-hover) hover:underline">
            Koşulları oku
          </Link>
        </p>
      ),
    });
  }
  if (boxes.length === 0) return null;

  return (
    <ul className="mt-4 space-y-3">
      {boxes.map(({ key, Icon, title, body }) => (
        <li key={key} className="flex gap-3 rounded-[12px] border border-[#292929] bg-[#171717] p-4">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--store-accent-soft) text-(--store-accent-text)">
            <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-[#A3A3A3]">
            <p className={`${storefrontDisplayClasses} mb-0.5 text-xs font-semibold text-[#F5F5F5]`}>{title}</p>
            {body}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** "Kargo ve İade" sekmesi — kutularla aynı gerçek bilgiler, düz metin. Bilgi yoksa null. */
export function PurchaseInfoDetails({ info, returnsHref }: { info: PurchaseInfo; returnsHref: string }) {
  const payments = paymentMethodLabels(info.payments, formatPrice);
  if (!info.shipping && !info.returns && payments.length === 0) return null;
  return (
    <div className="grid gap-6 text-sm leading-relaxed text-[#A3A3A3] md:grid-cols-3">
      {info.shipping ? (
        <section>
          <h3 className={`${storefrontDisplayClasses} mb-1.5 text-sm font-semibold text-[#F5F5F5]`}>Kargo</h3>
          {shippingLines(info.shipping).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      ) : null}
      {payments.length > 0 ? (
        <section>
          <h3 className={`${storefrontDisplayClasses} mb-1.5 text-sm font-semibold text-[#F5F5F5]`}>Ödeme seçenekleri</h3>
          <ul className="list-inside list-disc space-y-0.5">
            {payments.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {info.returns ? (
        <section>
          <h3 className={`${storefrontDisplayClasses} mb-1.5 text-sm font-semibold text-[#F5F5F5]`}>İade ve cayma</h3>
          <p>{returnsLine(info.returns)}</p>
          <Link href={returnsHref} className="mt-1 inline-block font-medium text-(--store-accent-text) hover:text-(--store-accent-text-hover) hover:underline">
            İade ve Cayma Koşulları →
          </Link>
        </section>
      ) : null}
    </div>
  );
}
