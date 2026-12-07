"use client";

/* [belmonta] İlan foto galerisi — sol kolonda, sağa-sola kaydırmalı
   (scroll-snap + ok butonları + sayaç + küçük önizlemeler). Fotoğraflar
   sayfa İÇİNDE gezilir, yeni sekme açılmaz (kullanıcı isteği 2026-12-08). */

import { useRef, useState } from "react";

export default function ListingGallery({ photos, title }: { photos: string[]; title: string }) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);

  const goTo = (i: number) => {
    const rail = railRef.current;
    if (!rail) return;
    const next = Math.min(Math.max(i, 0), photos.length - 1);
    rail.scrollTo({ left: next * rail.clientWidth, behavior: "smooth" });
  };

  const onScroll = () => {
    const rail = railRef.current;
    if (!rail) return;
    setIndex(Math.round(rail.scrollLeft / rail.clientWidth));
  };

  return (
    <div className="lg-wrap">
      <div className="lg-stage">
        <div className="lg-rail" ref={railRef} onScroll={onScroll}>
          {photos.map((src, i) => (
            <figure className="lg-slide" key={src}>
              <img src={src} alt={`${title} — fotoğraf ${i + 1}`} loading={i < 2 ? "eager" : "lazy"} />
            </figure>
          ))}
        </div>
        <button type="button" className="lg-nav prev" aria-label="Önceki fotoğraf" onClick={() => goTo(index - 1)}>
          ‹
        </button>
        <button type="button" className="lg-nav next" aria-label="Sonraki fotoğraf" onClick={() => goTo(index + 1)}>
          ›
        </button>
        <span className="lg-count">
          {index + 1} / {photos.length}
        </span>
      </div>
      <div className="lg-thumbs">
        {photos.map((src, i) => (
          <button
            type="button"
            key={src}
            className={`lg-thumb${i === index ? " on" : ""}`}
            onClick={() => goTo(i)}
            aria-label={`Fotoğraf ${i + 1}`}
          >
            <img src={src} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </div>
  );
}
