import type { ReactNode } from "react";
import Link from "next/link";
import { Landmark, Truck, UserPlus, type LucideIcon } from "lucide-react";
import { storeBase } from "@/lib/sites/store-href";
import { storefrontDisplayClasses } from "@/lib/utils/storefront-typography";
import { formatCampaignAmount, formatCampaignPercent, type CampaignBanner } from "@/lib/commerce/campaign-banners";

/**
 * Vitrin V3 — kampanya kartları (havale / hoş geldin / kargo). Hangi kartın
 * hangi sayıyla çıkacağı lib/commerce/campaign-banners.ts'te (saf kural,
 * hepsi mağaza ayarı). Bu bileşen yalnız görünüm: renkler mağaza temasının
 * --store-* token'larından; kancası yok, sunucu ve istemci sayfasında
 * kullanılabilir (bugün yalnız ürün sayfası, ileride sepet).
 *
 * Düzen: mobilde tek sütun; md ve üstünde kart sayısı kadar sütun (2 kart →
 * 2 sütun), böylece çıkmayan kart boşluk bırakmaz.
 */

const GRID_COLUMNS: Record<number, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
};

export function CampaignBanners({ storeSlug, banners, className = "" }: { storeSlug: string; banners: CampaignBanner[]; className?: string }) {
  if (banners.length === 0) return null;

  return (
    <section aria-label="Kampanyalar" className={`grid grid-cols-1 gap-4 ${GRID_COLUMNS[banners.length] ?? "md:grid-cols-3"} ${className}`}>
      {banners.map((banner) => (
        <CampaignBannerCard key={banner.kind} storeSlug={storeSlug} banner={banner} />
      ))}
    </section>
  );
}

function CampaignBannerCard({ storeSlug, banner }: { storeSlug: string; banner: CampaignBanner }) {
  if (banner.kind === "bank_transfer") {
    return (
      <Card highlighted icon={Landmark}>
        <Headline>
          <span className="text-white">{formatCampaignPercent(banner.percent)} İNDİRİM</span>
        </Headline>
        <Lead highlighted>Havale / EFT ile öde</Lead>
        <Note highlighted>Ürün tutarına anında uygulanır.</Note>
      </Card>
    );
  }

  if (banner.kind === "welcome") {
    return (
      <Card
        icon={UserPlus}
        action={
          <Link
            href={`${storeBase(storeSlug)}/hesap/kayit`}
            className={`${storefrontDisplayClasses} inline-flex h-9 shrink-0 items-center rounded-full bg-(--store-accent) px-4 text-xs font-semibold text-(--store-accent-ink) transition-colors hover:bg-(--store-accent-hover)`}
          >
            Üye Ol →
          </Link>
        }
      >
        <Headline>
          <span className="text-(--store-accent-text)">{formatCampaignPercent(banner.percent)}</span>{" "}
          <span className="text-[#F5F5F5]">HOŞ GELDİN</span>
        </Headline>
        <Lead>Üye ol, ilk siparişte kazan</Lead>
        {banner.combinesWithBankTransfer ? <Note>Havale indirimiyle birleşir.</Note> : null}
      </Card>
    );
  }

  return (
    <Card icon={Truck}>
      <Headline>
        <span className="text-(--store-accent-text)">ÜCRETSİZ</span> <span className="text-[#F5F5F5]">KARGO</span>
      </Headline>
      <Lead>{formatCampaignAmount(banner.threshold)} ve üzeri siparişlerde</Lead>
      <Note>Altındaki siparişlerde kargo {formatCampaignAmount(banner.shippingFee)}.</Note>
    </Card>
  );
}

function Card({
  highlighted = false,
  icon: Icon,
  action,
  children,
}: {
  highlighted?: boolean;
  icon: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={`relative flex flex-col gap-4 overflow-hidden rounded-[14px] border p-5 sm:p-6 ${
        highlighted ? "border-(--store-accent-text)/40" : "border-(--store-accent-text)/25 bg-[#141414]"
      }`}
      style={highlighted ? { background: "linear-gradient(135deg, var(--store-cta-from) 0%, var(--store-cta-to) 100%)" } : undefined}
    >
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-[10px] ${highlighted ? "bg-black/25 text-white" : "bg-(--store-accent-soft) text-(--store-accent-text)"}`}
      >
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">{children}</div>
        {action}
      </div>
    </div>
  );
}

function Headline({ children }: { children: ReactNode }) {
  return <p className={`${storefrontDisplayClasses} text-2xl font-bold leading-tight sm:text-[26px]`}>{children}</p>;
}

function Lead({ highlighted = false, children }: { highlighted?: boolean; children: ReactNode }) {
  return <p className={`mt-1 text-sm font-semibold ${highlighted ? "text-white" : "text-[#F5F5F5]"}`}>{children}</p>;
}

function Note({ highlighted = false, children }: { highlighted?: boolean; children: ReactNode }) {
  return <p className={`mt-0.5 text-xs ${highlighted ? "text-(--store-cta-ink-muted)" : "text-[#A3A3A3]"}`}>{children}</p>;
}
