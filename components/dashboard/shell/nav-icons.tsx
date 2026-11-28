import { BarChart3, Building2, Globe, Home, LayoutDashboard, LayoutTemplate, Megaphone, Package, Settings, ShoppingCart, Store, UserCog, Users, type LucideIcon } from "lucide-react";
import type { NavIconKey } from "./nav-model";

/** Menü modelindeki ikon anahtarı → lucide ikonu. Model saf kalsın diye eşleme burada. */
const ICONS: Record<NavIconKey, LucideIcon> = {
  home: Home,
  orders: ShoppingCart,
  products: Package,
  customers: Users,
  marketing: Megaphone,
  reports: BarChart3,
  storefront: LayoutTemplate,
  settings: Settings,
  overview: LayoutDashboard,
  "agency-customers": Building2,
  "agency-stores": Store,
  "agency-websites": Globe,
  "agency-users": UserCog,
};

export function NavIcon({ name, className }: { name: NavIconKey; className?: string }) {
  const Icon = ICONS[name];
  return <Icon aria-hidden="true" className={className ?? "h-[18px] w-[18px] shrink-0"} strokeWidth={1.75} />;
}
