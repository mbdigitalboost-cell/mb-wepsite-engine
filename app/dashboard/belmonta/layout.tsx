import { requireAdmin } from "@/lib/auth/require-admin";
import { BelmontaNav } from "./belmonta-nav";

/** [panel] Belmont çalışma alanı: sekmeler + altındaki ekranlar. */
export default async function BelmontaLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div>
      <BelmontaNav />
      {children}
    </div>
  );
}
