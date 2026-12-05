import type { ReactNode } from "react";

/**
 * [karpanel] Boş durum.
 *
 * Panelin her sayfasında "Ürün yok.", "Henüz hareket yok." gibi gri tek
 * cümleler vardı. Boş ekran kullanıcının ürünü ilk gördüğü yerdir ve o
 * cümleler çıkmaz sokaktı: durumu bildiriyor, ne yapılacağını söylemiyordu.
 *
 * Buradaki kural: başlık DURUMU söyler, açıklama NEDENİNİ, buton da
 * ÇIKIŞI gösterir. Çıkışı olmayan bir boşluk varsa (başka bir sayfa
 * dolmadan burası dolmayacaksa) oraya yönlendirilir.
 */
export function PanelEmpty({
  title,
  children,
  actions,
}: {
  title: string;
  children?: ReactNode;
  actions?: { href: string; label: string; primary?: boolean }[];
}) {
  return (
    <div className="kp-boxempty">
      <b>{title}</b>
      {children ? <p>{children}</p> : null}
      {actions && actions.length > 0 ? (
        <div className="kp-empty-actions">
          {actions.map((action) => (
            <a key={action.href} className={`kp-btn${action.primary ? " kp-pri" : ""}`} href={action.href}>
              {action.label}
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}
