import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Vitrin V1 — mağaza sayfalarının içerik genişliği (max-w-7xl). Ortak
 * `Container` (components/ui/container.tsx, max-w-6xl) Petra ve diğer
 * sitelerce de kullanıldığı için DEĞİŞTİRİLMEDİ. Ona `className="max-w-7xl"`
 * geçmek de güvenilir değil: lib/utils/cn.ts twMerge yapmıyor, iki max-w
 * sınıfı birlikte kalır ve hangisinin kazanacağı CSS sırasına bağlı olur.
 * Bu yüzden aynı yatay boşlukları taşıyan ayrı bir sarmalayıcı. Header ve
 * footer da STORE_CONTENT_WIDTH'i kullanır.
 */
export const STORE_CONTENT_WIDTH = "max-w-7xl";

export function StoreContainer({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full px-4 sm:px-6 lg:px-8", STORE_CONTENT_WIDTH, className)} {...props} />;
}
