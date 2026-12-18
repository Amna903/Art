"use client";

import { ArtworkImage } from "@/components/ui/ArtworkImage";
import Link from "@/components/i18n/Link";
import { getArtistSlugByName } from "@/lib/data/artists";
import { useLanguage } from "@/lib/i18n";
import { usePublicPrices } from "@/lib/data/use-public-prices";
import { ListingBuyRow } from "@/components/enquiry/ListingBuyRow";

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
  const { t } = useLanguage();
  const prices = usePublicPrices(picks.map((p) => p.slug));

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
              <Link
                href={`/artworks/${pick.slug}`}
                className="relative mb-6 overflow-hidden aspect-square bg-surface-container block"
              >
                <ArtworkImage
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-contain p-4 transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  alt={pick.title}
                  src={pick.image}
                />
              </Link>

              <div className="flex flex-col gap-4">
                <div>
                  <p className="font-label-caps text-tiny text-secondary mb-1">{t(pick.collection)}</p>
                  <Link href={`/artworks/${pick.slug}`}>
                    <h3 className="font-headline-sm text-headline-sm hover:text-secondary transition-colors">
                      {pick.title}
                    </h3>
                  </Link>
                  <Link
                    href={`/artists/${pick.artistSlug || getArtistSlugByName(pick.artist)}`}
                    className="font-body-md text-on-surface-variant italic hover:text-secondary hover:underline transition-colors block mt-0.5"
                  >
                    {pick.artist}
                  </Link>
                </div>
                <ListingBuyRow
                  slug={pick.slug}
                  title={pick.title}
                  artist={pick.artist}
                  image={pick.image}
                  price={prices[pick.slug]}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
