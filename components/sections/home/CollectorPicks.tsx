"use client";

import { useState } from "react";
import { ArtworkImage } from "@/components/ui/ArtworkImage";
import Link from "@/components/i18n/Link";
import { getArtistSlugByName } from "@/lib/data/artists";
import { EnquiryModal } from "@/components/enquiry/EnquiryModal";
import { useLanguage } from "@/lib/i18n";
import { PriceUponRequest } from "@/components/enquiry/PriceUponRequest";
import { usePublicPrices, useShowPrices } from "@/lib/data/use-public-prices";

export type CollectorPick = {
  slug: string;
  title: string;
  artist: string;
  /** The artist's real profile address (from the artwork record). */
  artistSlug: string;
  collection: string;
  image: string;
};

type CollectorPicksProps = {
  picks: CollectorPick[];
};

export function CollectorPicks({ picks }: CollectorPicksProps) {
  const [active, setActive] = useState<CollectorPick | null>(null);
  const { t } = useLanguage();
  const prices = usePublicPrices(picks.map((p) => p.slug));
  const priceShown = useShowPrices();
  const enquireLabel = priceShown ? t("Enquire about artwork") : t("Request Price");

  return (
    <section className="py-section-gap px-gutter-page">
      <div className="max-w-container-max mx-auto">
        <div className="text-center mb-20">
          <h2 className="font-headline-md text-headline-md mb-4">{t("A work to live with")}</h2>
          <p className="text-lg leading-[1.6] text-on-surface-variant max-w-xl mx-auto">
            {t("Some works stay with you long after the first encounter. Explore available pieces and find the one you want to return to, day after day.")}
          </p>
          <Link href="/virtual-gallery" className="mt-5 inline-block border-b border-current pb-1 text-base hover:border-[var(--nua-red)] hover:text-[var(--nua-red)]">
            {t("View available works")}
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-16">
          {picks.map((pick) => (
            <div key={pick.slug} className="group flex flex-col">
              <div
                onClick={() => setActive(pick)}
                className="relative mb-6 overflow-hidden aspect-square cursor-pointer bg-surface-container"
              >
                <ArtworkImage
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-contain p-4 transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  alt={pick.title}
                  src={pick.image}
 />
                {/* Subtle hover pill badge at bottom right instead of heavy full-image cover */}
                <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                  <span className="bg-primary text-on-primary text-tiny font-navigation uppercase tracking-widest px-4 py-2 shadow-lg">
                    {enquireLabel}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-start gap-4">
                <div>
                  <p className="font-label-caps text-tiny text-secondary mb-1">{t(pick.collection)}</p>
                  <h3
                    onClick={() => setActive(pick)}
                    className="font-headline-sm text-headline-sm cursor-pointer hover:text-secondary transition-colors"
                  >
                    {pick.title}
                  </h3>
                  <Link
                    href={`/artists/${pick.artistSlug || getArtistSlugByName(pick.artist)}`}
                    className="font-body-md text-on-surface-variant italic hover:text-secondary hover:underline transition-colors block mt-0.5"
                  >
                    {pick.artist}
                  </Link>
                </div>
                <div className="text-right shrink-0">
                  {prices[pick.slug] !== undefined && (
                    <PriceUponRequest className="block text-sm mb-1" price={prices[pick.slug]} />
                  )}
                  <button
                    onClick={() => setActive(pick)}
                    className="font-navigation text-small uppercase tracking-widest text-secondary hover:text-primary border-b border-secondary/30 hover:border-primary transition-all pb-0.5"
                  >
                    {enquireLabel}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <EnquiryModal
        open={!!active}
        onClose={() => setActive(null)}
        artworkSlug={active?.slug ?? ""}
        artworkTitle={active?.title ?? ""}
        artistName={active?.artist}
        artworkImage={active?.image}
 />
    </section>
  );
}
