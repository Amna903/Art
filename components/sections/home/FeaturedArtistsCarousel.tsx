"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "@/components/i18n/Link";
import { useBrokenImage } from "@/lib/utils/use-broken-image";
import { useLanguage } from "@/lib/i18n";
import { getCountryDisplayName } from "@/lib/data/africa";

export type FeaturedCard = {
  artistSlug: string;
  artistName: string;
  artworkSlug: string;
  artworkTitle: string;
  country: string;
  image: string;
};

/**
 * Horizontal scroll-snap carousel. Touch swiping works natively via
 * overflow-x-auto; this layer adds working prev/next arrows and
 * mouse-drag-to-swipe for desktop pointers (touch/pen are left alone so the
 * browser's own momentum scrolling handles them).
 */
export function FeaturedArtistsCarousel({ cards }: { cards: FeaturedCard[] }) {
  const { t, language } = useLanguage();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startScrollLeft: number } | null>(null);
  const dragged = useRef(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const updateEdges = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft >= el.scrollWidth - el.clientWidth - 4);
  };

  useEffect(() => {
    updateEdges();
    const el = scrollerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateEdges, { passive: true });
    window.addEventListener("resize", updateEdges);
    return () => {
      el.removeEventListener("scroll", updateEdges);
      window.removeEventListener("resize", updateEdges);
    };
  }, [cards.length]);

  const scrollByCard = (direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const el = scrollerRef.current;
    if (!el) return;
    drag.current = { startX: e.clientX, startScrollLeft: el.scrollLeft };
    dragged.current = false;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || e.pointerType !== "mouse") return;
    const el = scrollerRef.current;
    if (!el) return;
    const dx = e.clientX - drag.current.startX;
    if (!dragged.current) {
      if (Math.abs(dx) < 5) return;
      dragged.current = true;
      el.setPointerCapture(e.pointerId);
    }
    el.scrollLeft = drag.current.startScrollLeft - dx;
  };

  const onClickCapture = (e: React.MouseEvent) => {
    if (dragged.current) {
      e.preventDefault();
      e.stopPropagation();
      dragged.current = false;
    }
  };

  const endDrag = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    drag.current = null;
  };

  return (
    <>
      <div className="flex justify-between items-end mb-10 sm:mb-16 gap-4">
        <div className="max-w-2xl">
          <h2 className="font-headline-md text-headline-md">{t("Discover More Artworks")}</h2>
          <p className="mt-4 text-lg leading-[1.6] text-on-surface-variant">
            {t("Explore works from our artists — each piece a distinct voice, ready to live with.")}
          </p>
          <Link href="/virtual-gallery" className="mt-5 inline-block border-b border-current pb-1 text-base hover:border-[var(--nua-red)] hover:text-[var(--nua-red)]">
            {t("Discover More Artworks")}
          </Link>
        </div>
        <div className="flex space-x-4">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            disabled={atStart}
            aria-label={t("Scroll left")}
            className="w-12 h-12 border border-primary/20 flex items-center justify-center hover:bg-primary hover:text-on-primary transition-all disabled:opacity-30 disabled:pointer-events-none"
          >
            <span className="material-symbols-outlined">west</span>
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            disabled={atEnd}
            aria-label={t("Scroll right")}
            className="w-12 h-12 border border-primary/20 flex items-center justify-center hover:bg-primary hover:text-on-primary transition-all disabled:opacity-30 disabled:pointer-events-none"
          >
            <span className="material-symbols-outlined">east</span>
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={onClickCapture}
        className="flex gap-12 overflow-x-auto no-scrollbar snap-x-mandatory pb-8 cursor-grab active:cursor-grabbing"
      >
        {cards.map((card) => (
          <div key={card.artworkSlug} className="min-w-[min(82vw,400px)] snap-center group">
            <Link
              href={`/artworks/${card.artworkSlug}`}
              className="block"
              aria-label={t("{title} by {artist}", { title: card.artworkTitle, artist: card.artistName })}
            >
              <div className="aspect-[4/5] overflow-hidden mb-6 relative bg-surface-container">
                <CardPhoto title={card.artworkTitle} src={card.image} />
              </div>
              <h3 className="font-headline-sm text-headline-sm mb-1 group-hover:text-secondary transition-colors">
                {card.artworkTitle}
              </h3>
            </Link>
            <Link
              href={`/artists/${card.artistSlug}`}
              className="font-body-md text-on-surface-variant italic hover:text-secondary hover:underline transition-colors"
            >
              {card.artistName}
            </Link>
            <p className="font-body-md text-on-surface-variant uppercase tracking-widest text-xs mt-1">
              {getCountryDisplayName(card.country, language)}
            </p>
          </div>
        ))}
      </div>
    </>
  );
}

/** Artwork image, or initials on --nua-paper when missing / broken. */
function CardPhoto({ title, src }: { title: string; src: string }) {
  const { broken, ref, onError } = useBrokenImage();
  if (!src?.trim() || broken) {
    return (
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-surface-container-low font-display text-6xl text-[var(--nua-grey)]">
        {title
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")}
      </span>
    );
  }
  return (
    <Image
      fill
      sizes="(max-width: 488px) 82vw, 400px"
      draggable={false}
      className="object-contain p-4 transition-transform duration-700 group-hover:scale-105"
      alt={title}
      src={src}
      ref={ref}
      onError={onError}
    />
  );
}
