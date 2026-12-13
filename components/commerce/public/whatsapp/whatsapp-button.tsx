"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { whatsappLink, whatsappProductMessage } from "@/lib/commerce/whatsapp";

/**
 * Vitrin V2 — sağ altta sabit "WhatsApp ile yazın" butonu (mağaza layout'u).
 *
 * - Numara ve varsayılan mesaj layout'tan gelir (mağazanın profili + kendi
 *   alan adı). Numara yoksa hiçbir şey render edilmez.
 * - Ürün sayfası useWhatsAppProduct() ile ürün adını/adresini bildirir; mesaj
 *   "şu ürün hakkında bilgi almak istiyorum: …" olur.
 * - Ödeme sayfalarında (/odeme/…) ve yazdırmada gizli.
 * - Altta sabit duran katmanların (ürün sayfasının mobil sepet çubuğu, çerez
 *   bandı — `data-bottom-overlay` işaretli) üstünde durur, üstlerine binmez.
 */

type ProductInfo = { name: string; url: string } | null;

const WhatsAppProductContext = createContext<((product: ProductInfo) => void) | null>(null);

/** Ürün sayfası çağırır: buton mesajına ürün adı + adresi eklenir. Sayfadan çıkınca temizlenir. */
export function useWhatsAppProduct(name: string) {
  const setProduct = useContext(WhatsAppProductContext);
  useEffect(() => {
    if (!setProduct) return;
    setProduct({ name, url: window.location.href.split("#")[0] });
    return () => setProduct(null);
  }, [name, setProduct]);
}

function useBottomOverlayOffset(): number {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        let max = 0;
        document.querySelectorAll<HTMLElement>("[data-bottom-overlay]").forEach((element) => {
          const rect = element.getBoundingClientRect();
          if (rect.height > 0 && rect.width > 0 && getComputedStyle(element).display !== "none") {
            max = Math.max(max, window.innerHeight - rect.top);
          }
        });
        setOffset(Math.max(0, Math.round(max)));
      });
    };
    measure();
    const mutation = new MutationObserver(measure);
    mutation.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      mutation.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  return offset;
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" fill="currentColor">
      <path d="M16.004 3C9.375 3 4 8.373 4 15c0 2.385.697 4.61 1.898 6.483L4 29l7.72-1.86A11.95 11.95 0 0 0 16.004 27C22.63 27 28 21.627 28 15S22.63 3 16.004 3Zm0 21.8a9.77 9.77 0 0 1-4.98-1.36l-.357-.212-4.58 1.104 1.13-4.46-.233-.37A9.76 9.76 0 0 1 6.2 15c0-5.405 4.398-9.8 9.804-9.8 5.404 0 9.796 4.395 9.796 9.8 0 5.405-4.392 9.8-9.796 9.8Zm5.37-7.34c-.294-.147-1.74-.858-2.01-.956-.27-.098-.466-.147-.662.147-.196.294-.76.956-.932 1.152-.172.196-.343.22-.637.074-.294-.147-1.242-.458-2.366-1.46-.874-.78-1.465-1.743-1.637-2.037-.172-.294-.018-.453.129-.6.132-.131.294-.343.441-.514.147-.172.196-.294.294-.49.098-.196.049-.368-.025-.514-.073-.147-.661-1.594-.906-2.183-.239-.573-.481-.495-.662-.504l-.564-.01a1.08 1.08 0 0 0-.784.368c-.27.294-1.029 1.006-1.029 2.453 0 1.447 1.054 2.845 1.2 3.041.148.196 2.073 3.165 5.023 4.438.702.303 1.25.484 1.677.62.705.224 1.346.192 1.853.117.565-.085 1.74-.711 1.985-1.398.245-.686.245-1.275.172-1.398-.073-.122-.27-.196-.564-.343Z" />
    </svg>
  );
}

export function WhatsAppProvider({ number, defaultMessage, children }: { number: string | null; defaultMessage: string; children: ReactNode }) {
  const [product, setProduct] = useState<ProductInfo>(null);
  return (
    <WhatsAppProductContext.Provider value={setProduct}>
      {children}
      {number ? <WhatsAppFloatingButton number={number} message={product ? whatsappProductMessage(product.name, product.url) : defaultMessage} /> : null}
    </WhatsAppProductContext.Provider>
  );
}

function WhatsAppFloatingButton({ number, message }: { number: string; message: string }) {
  const pathname = usePathname();
  const overlayOffset = useBottomOverlayOffset();
  if (/\/odeme(\/|$)/.test(pathname)) return null;
  return (
    <a
      href={whatsappLink(number, message)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp ile yazın"
      title="WhatsApp ile yazın"
      style={{ bottom: `calc(${overlayOffset}px + 16px + env(safe-area-inset-bottom, 0px))` }}
      className="fixed right-4 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/40 transition-[transform,bottom] hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white print:hidden sm:right-6"
    >
      <WhatsAppIcon />
    </a>
  );
}
