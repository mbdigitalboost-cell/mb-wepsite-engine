/**
 * Admin Yenileme — panel düğmelerinin ortak sınıfları (tasarım dokümanı §7).
 * Birincil: koyu zemin, beyaz yazı. İkincil: beyaz zemin, kenarlıklı.
 * Tehlikeli: kırmızı yazı. Hepsi 8px köşe ve en az 40px yükseklik.
 * Düğme, bağlantı ve `formAction`lı gönder düğmeleri aynı sınıfları kullanır.
 */
const BASE =
  "admin-focus inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";

const VARIANTS = {
  primary: "bg-[var(--admin-text)] text-white hover:bg-black",
  secondary: "border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text)] hover:bg-[var(--admin-border-soft)]",
  danger: "border border-[#fecaca] bg-[var(--admin-surface)] text-[#991b1b] hover:bg-[#fee2e2]",
} as const;

export type AdminButtonVariant = keyof typeof VARIANTS;

export function adminButtonClasses(variant: AdminButtonVariant): string {
  return `${BASE} ${VARIANTS[variant]}`;
}

/** Panel form alanlarının (girdi, seçim) ortak sınıfları: beyaz zemin, 8px köşe, 40px. */
export const adminFieldClasses =
  "admin-focus h-10 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text)]";
