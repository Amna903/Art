"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { siteMediaUrl } from "@/lib/images/thumb-url";

type Photo = { id: string; image: string; thumb: string; credit: string };

/** One event's photos: a wide lead, then a grid. Each opens full-size, with
 * swipe, arrow keys or buttons to move through this event only. */
export function EventPhotos({ title, photos }: { title: string; photos: Photo[] }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState<number | null>(null);
  const [lead, ...rest] = photos;
  const alt = (i: number) => t("{title}, photo {n}", { title, n: i + 1 });

  return (
    <>
      <figure>
        <button type="button" onClick={() => setOpen(0)} className="relative block aspect-[3/2] w-full cursor-zoom-in overflow-hidden bg-surface-container md:aspect-[2/1]">
          <Image src={lead.image} alt={alt(0)} fill sizes="100vw" className="object-cover" />
        </button>
        <Credit name={lead.credit} />
      </figure>
      {rest.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 md:gap-x-4">
          {rest.map((p, i) => (
            <li key={p.id}>
              <figure>
                <button type="button" onClick={() => setOpen(i + 1)} className="relative block aspect-square w-full cursor-zoom-in overflow-hidden bg-surface-container">
                  <Image src={p.thumb} alt={alt(i + 1)} fill sizes="(max-width: 768px) 50vw, 33vw" className="object-cover" />
                </button>
                <Credit name={p.credit} />
              </figure>
            </li>
          ))}
        </ul>
      )}
      {open !== null && <Lightbox photos={photos} index={open} alt={alt} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
}

function Credit({ name }: { name: string }) {
  const { t } = useLanguage();
  return <figcaption className="mt-1.5 text-xs text-on-surface-variant">{t("Photo: {name}", { name })}</figcaption>;
}

function Lightbox({ photos, index, alt, onIndex, onClose }: {
  photos: Photo[];
  index: number;
  alt: (i: number) => string;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const startX = useRef<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const go = (step: number) => onIndex((index + step + photos.length) % photos.length);
  const photo = photos[index];

  // A modal <dialog> keeps focus inside, closes on Esc and returns focus after.
  useEffect(() => {
    const el = dialog.current;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el?.showModal();
    return () => {
      document.body.style.overflow = prev;
      el?.close();
    };
  }, []);

  const arrow = "absolute top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center text-4xl text-white/80 hover:text-white md:flex";
  return (
    <dialog
      ref={dialog}
      aria-label={alt(index)}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
      onTouchStart={(e) => {
        startX.current = e.touches.length === 1 ? e.touches[0].clientX : null;
      }}
      onTouchEnd={(e) => {
        if (startX.current === null) return;
        const dx = e.changedTouches[0].clientX - startX.current;
        startX.current = null;
        if (Math.abs(dx) > 45) go(dx < 0 ? 1 : -1);
      }}
      className="m-0 h-[100dvh] max-h-none w-screen max-w-none touch-pan-y bg-black text-white"
    >
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-2 py-14 md:px-16">
        {/* Plain img: shown at its natural proportions, loaded only when opened. */}
        <img key={photo.id} src={siteMediaUrl(photo.image)} alt={alt(index)} draggable={false} className="min-h-0 max-w-full flex-initial select-none object-contain" />
        <p className="shrink-0 text-sm text-white/80">
          {t("Photo: {name}", { name: photo.credit })} · {index + 1} / {photos.length}
        </p>
      </div>
      <button type="button" onClick={onClose} aria-label={t("Close")} className="material-symbols-outlined absolute right-3 top-2 z-10 flex h-11 w-11 items-center justify-center">
        close
      </button>
      {photos.length > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label={t("Previous photo")} className={`${arrow} left-2`}>‹</button>
          <button type="button" onClick={() => go(1)} aria-label={t("Next photo")} className={`${arrow} right-2`}>›</button>
        </>
      )}
    </dialog>
  );
}
