import { storeBase } from "@/lib/sites/store-href";
import Link from "next/link";
import { getPublicStoreProfile } from "@/lib/commerce/public/profile";
import { getStorefrontTexts } from "@/lib/commerce/public/storefront-texts";
import { storefrontDisplayClasses } from "@/lib/utils/storefront-typography";
import { StoreContainer } from "@/components/commerce/public/store-container";
import { getStorefrontShowcase } from "@/lib/commerce/public/storefront-showcases";

/**
 * Faz 12 devamı (B), Faz 12 devamı (bu tur, Part A) — tam genişlikte turuncu
 * CTA bandı. Başlangıçta "Silahını Seç" akışının 3 sayfasına özel yazılmıştı
 * (dosya adı silahini-sec-cta-band.tsx, export SilahiniSecCtaBand'tı) — bu
 * turda ürün detay sayfası (/urun/[productSlug]) da AYNI banda ihtiyaç
 * duyunca isim artık yanıltıcıydı (sadece o akışa özel değil), bu yüzden
 * dosya + export adı genelleştirildi: fonksiyonel davranış DEĞİŞMEDİ, sadece
 * isim. Hâlâ tenant-bağımsız/genel — kendi verisini
 * (store_profiles.social_links.instagram) kendi çözüyor, çağıran sayfalar
 * sadece storeId/storeSlug veriyor.
 *
 * RENK (Vitrin V2) — zemin gradyanı, metin ve buton rengi mağaza temasının
 * --store-cta-* token'larından gelir (lib/commerce/public/store-theme.ts).
 * Varsayılan tema: turuncu gradyan + koyu metin; kendi teması olan mağaza
 * (ör. bordo gradyan + beyaz metin, siyah buton + beyaz yazı) bunu ezer.
 *
 * METİN — başlık görevin kendi verdiği örnek metin (kaldırılan "Formdan
 * Ekipmana" bölümünün doğrulanmış süreç bilgisine dayanıyor, filigranlı
 * görsel olmadan). Alt metin YENİ bir iddia/istatistik DEĞİL — Faz 7.3'ün
 * hero'sunda zaten onaylanmış AYNI cümle ("Kydex'in hassasiyeti. Sahaya
 * hazır performans.") burada tekrar kullanılıyor.
 *
 * CTA HEDEFİ — vitrin `ctaBandLink` tanımladıysa buton o mağaza içi yola
 * gider (yazısı da oradan). Tanımlı değilse: store_profiles.social_links.instagram doluysa (Taktikalp46
 * için Faz 7.3'te zaten dolduruldu: https://www.instagram.com/taktikalp46)
 * ORAYA, yoksa /silahini-sec'e (diğer markalara göz at) yönlendirir. Bu
 * karar HER SAYFA YÜKLEMESİNDE canlı DB satırından okunuyor, hardcoded
 * değil — profil sonradan değişirse/silinirse bant otomatik /silahini-sec'e
 * döner. Ürün detay sayfasından çağrıldığında da hedef AYNI (silahini-sec'e
 * ya da Instagram'a) — "ürün sayfasına özel" bir hedef istenmedi.
 */
export async function StorefrontCtaBand({ storeId, storeSlug }: { storeId: string; storeSlug: string }) {
  // Faz 39 — bandın metni mağazanın kendi ayarından (admin → Ayarlar → Vitrin
  // metinleri). Başlık yoksa bant hiç gösterilmez (uydurma varsayılan yok).
  const [profile, texts] = await Promise.all([getPublicStoreProfile(storeId), getStorefrontTexts(storeId)]);
  if (!texts.ctaBandTitle) return null;
  const instagramUrl =
    typeof profile?.socialLinks.instagram === "string" && profile.socialLinks.instagram.trim().length > 0
      ? profile.socialLinks.instagram
      : null;

  const ctaClassName = `${storefrontDisplayClasses} inline-flex h-12 items-center justify-center rounded-full border-2 border-[#0A0A0A] bg-[#0A0A0A] px-7 text-sm font-semibold text-(--store-cta-button-text) transition-colors hover:bg-transparent hover:text-(--store-cta-ink)`;
  // Vitrin V3 — vitrin bir arka plan fotoğrafı tanımladıysa (yol, filtre ve
  // katman mağazanın kendi klasöründen) gradyanın yerine o kullanılır.
  // Sayfanın altında olduğu için tembel yüklenir.
  const showcase = getStorefrontShowcase(storeSlug);
  const background = showcase?.ctaBandBackground ?? null;
  // Vitrin bandın butonu için mağaza içi bir hedef tanımladıysa o kullanılır.
  const ctaLink = showcase?.ctaBandLink ?? null;

  return (
    <div
      className={background ? "relative isolate overflow-hidden bg-[#0A0A0A]" : undefined}
      style={background ? undefined : { background: "linear-gradient(135deg, var(--store-cta-from) 0%, var(--store-cta-to) 100%)" }}
    >
      {background ? (
        <>
          <picture>
            <source type="image/webp" srcSet={background.webp} />
            <img
              src={background.jpg}
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 -z-10 h-full w-full object-cover object-center"
              style={{ filter: background.filter }}
            />
          </picture>
          <div aria-hidden="true" className="absolute inset-0 -z-10" style={{ background: background.overlay }} />
        </>
      ) : null}
      <StoreContainer className="flex flex-col items-center gap-4 py-14 text-center">
        <h2 className={`${storefrontDisplayClasses} max-w-2xl text-2xl font-bold leading-tight text-(--store-cta-ink) sm:text-3xl`}>
          {texts.ctaBandTitle}
        </h2>
        {texts.ctaBandSubtitle ? <p className="max-w-lg text-sm text-(--store-cta-ink)">{texts.ctaBandSubtitle}</p> : null}
        {ctaLink ? (
          <Link href={`${storeBase(storeSlug)}${ctaLink.path}`} className={ctaClassName}>
            {ctaLink.label}
          </Link>
        ) : instagramUrl ? (
          <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className={ctaClassName}>
            Bizi Instagram&apos;da Takip Et →
          </a>
        ) : (
          <Link href={`${storeBase(storeSlug)}/silahini-sec`} className={ctaClassName}>
            Diğer Markalara Göz At →
          </Link>
        )}
      </StoreContainer>
    </div>
  );
}
