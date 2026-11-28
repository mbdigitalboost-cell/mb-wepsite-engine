/**
 * Admin Yenileme — durum rozeti (tasarım dokümanı §7 renkleri). Metin
 * çağırandan gelir (ör. ORDER_STATUS_LABELS); burada metin uydurulmaz.
 */
export type StatusPillVariant = "warning" | "success" | "danger" | "info" | "neutral";

const VARIANTS: Record<StatusPillVariant, string> = {
  warning: "bg-[#fef3c7] text-[#92400e]",
  success: "bg-[#dcfce7] text-[#166534]",
  danger: "bg-[#fee2e2] text-[#991b1b]",
  info: "bg-[#dbeafe] text-[#1e40af]",
  neutral: "bg-[#f3f4f6] text-[#4b5563]",
};

export function StatusPill({ variant, children, title }: { variant: StatusPillVariant; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${VARIANTS[variant]}`}>
      {children}
    </span>
  );
}

/** Eski Badge varyant adlarını (order-status-labels.ts) rozet varyantına çevirir; bilinmeyen ad nötr olur. */
export function toPillVariant(badgeVariant: string): StatusPillVariant {
  return badgeVariant === "warning" || badgeVariant === "success" || badgeVariant === "danger" || badgeVariant === "info" ? badgeVariant : "neutral";
}
