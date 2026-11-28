import { Suspense } from "react";
import { signOutAction } from "@/lib/auth/sign-out-action";
import { SideNav } from "./side-nav";
import type { ShellData } from "./switcher-model";
import { TopBar } from "./top-bar";

/**
 * Admin Yenileme Faz 1 — `/dashboard` ağacının tek kabuğu (Yön A): koyu üst
 * çubuk, açık gri zemin, solda menü. Sayfaların içi bu fazda değişmedi.
 *
 * Bu bileşenin çizilmesi oturumun doğrulandığı anlamına gelir
 * (app/dashboard/layout.tsx önce requireSession + MFA kontrolünü yapar).
 * Kabuk yetki VERMEZ: menü ve değiştirici yalnız görünüştür, her sayfa
 * kendi `require*` kontrolünü ayrıca yapar.
 *
 * `data` oturum başına sunucuda yüklenir; "hangi mağazadayım" istemcide
 * adresten seçilir (use-shell.ts), bu yüzden mağaza değiştirince ad, renk
 * ve rozet kök layout yeniden çalışmadan doğru olur.
 */
export function AdminShell({ data, children }: { data: ShellData; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar data={data} signOutAction={signOutAction} />
      <div className="flex min-h-0 flex-1">
        <aside className="sticky top-[var(--admin-topbar-height)] hidden h-[calc(100vh-var(--admin-topbar-height))] w-[var(--admin-nav-width)] shrink-0 overflow-y-auto border-r border-black/5 bg-[var(--admin-nav)] md:block">
          <Suspense fallback={null}>
            <SideNav data={data} />
          </Suspense>
        </aside>
        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
