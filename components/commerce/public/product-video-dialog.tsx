"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { youtubeEmbedUrl, type YouTubeVideo } from "@/lib/commerce/youtube";

/**
 * Ürün videosu oynatıcı penceresi (YouTube, çerezsiz alan adı).
 *
 * - iframe YALNIZ pencere açıkken render edilir: sayfa açılışında YouTube'a
 *   hiçbir istek gitmez; kapanınca iframe DOM'dan kalkar ve video durur.
 * - Yerel <dialog> + showModal(): arka plan etkisiz (inert), odak pencerede
 *   kalır, ESC kapatır, kapanınca odak tetikleyen düğmeye döner. Açılınca
 *   odak X düğmesine verilir.
 * - Dış alana tıklama kapatır: dialog tüm ekranı kaplar; içerik dışındaki
 *   tıklamanın hedefi dialog'un kendisidir.
 * - Oran: normal video 16:9; Shorts 9:16 (mobilde ekran yüksekliğine kadar).
 */
export function ProductVideoDialog({
  video,
  title,
  open,
  onClose,
}: {
  video: YouTubeVideo;
  title: string;
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      closeRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} — video`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none items-center justify-center bg-transparent p-0 backdrop:bg-black/85 open:flex"
    >
      {open ? (
        <>
          <div
            data-video-frame={video.isShort ? "short" : "landscape"}
            className={
              video.isShort
                ? "aspect-9/16 w-[min(100vw,calc(100dvh*9/16))] overflow-hidden bg-black sm:w-[min(92vw,calc(90dvh*9/16))] sm:rounded-xl"
                : "aspect-video w-[min(94vw,1200px,calc(88dvh*16/9))] overflow-hidden rounded-xl bg-black"
            }
          >
            <iframe
              src={youtubeEmbedUrl(video.id)}
              title={`${title} — video`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="h-full w-full border-0"
            />
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Videoyu kapat"
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/25 transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </>
      ) : null}
    </dialog>
  );
}
