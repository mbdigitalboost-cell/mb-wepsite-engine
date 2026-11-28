/** Admin Yenileme — sayfa içi bilgi/uyarı/hata/başarı kutusu. */
export type NoticeTone = "info" | "warning" | "danger" | "success";

const TONES: Record<NoticeTone, string> = {
  info: "border-[#bfdbfe] bg-[#eff6ff] text-[#1e3a8a]",
  warning: "border-[#fed7aa] bg-[#fff7ed] text-[#7c2d12]",
  danger: "border-[#fecaca] bg-[#fef2f2] text-[#7f1d1d]",
  success: "border-[#bbf7d0] bg-[#f0fdf4] text-[#14532d]",
};

export function NoticeBox({ tone, children, className }: { tone: NoticeTone; children: React.ReactNode; className?: string }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${TONES[tone]} ${className ?? ""}`}>
      {children}
    </div>
  );
}
