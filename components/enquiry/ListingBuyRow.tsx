"use client";

import Link from "@/components/i18n/Link";
import { track } from "@/lib/analytics";
import { PAYMENTS_ENABLED } from "@/lib/features";
import { useLanguage } from "@/lib/i18n";
import { PriceUponRequest } from "./PriceUponRequest";
import { RequestPriceButton } from "./RequestPriceButton";

type Props = {
  slug: string;
  title: string;
  artist?: string | null;
  image?: string;
  /** Public price when known; omit / null / undefined → enquire-only. */
  price?: number | null;
  /** Compact text link style (grids) vs stacked buttons. */
  layout?: "inline" | "stack";
  className?: string;
};

/**
 * Listing-card purchase row: clickable price + Purchase Artwork (when a
 * public price is available), with enquire kept as a secondary action.
 */
export function ListingBuyRow({
  slug,
  title,
  artist,
  image,
  price,
  layout = "inline",
  className = "",
}: Props) {
  const { t } = useLanguage();
  const canBuy = PAYMENTS_ENABLED && price != null && price > 0;
  const checkoutHref = `/checkout?artwork=${encodeURIComponent(slug)}`;

  if (layout === "stack") {
    return (
      <div className={`flex flex-col gap-3 ${className}`}>
        {canBuy ? (
          <>
            <Link
              href={checkoutHref}
              onClick={() => track({ type: "checkout_start" })}
              className="font-headline-sm text-headline-sm text-secondary hover:underline"
            >
              <PriceUponRequest price={price} />
            </Link>
            <Link
              href={checkoutHref}
              onClick={() => track({ type: "checkout_start" })}
              className="bg-primary text-on-primary text-center font-navigation text-navigation uppercase tracking-widest py-3 px-6 hover:bg-secondary transition-colors"
            >
              {t("Purchase Artwork")}
            </Link>
            <RequestPriceButton
              artworkSlug={slug}
              artworkTitle={title}
              artistName={artist ?? undefined}
              artworkImage={image}
              className="font-navigation text-small uppercase tracking-widest text-on-surface-variant hover:text-secondary border-b border-transparent hover:border-secondary transition-all pb-0.5 self-center"
            />
          </>
        ) : (
          <>
            <PriceUponRequest className="font-body-md" price={price} />
            <RequestPriceButton
              artworkSlug={slug}
              artworkTitle={title}
              artistName={artist ?? undefined}
              artworkImage={image}
              className="bg-primary text-on-primary font-navigation text-navigation uppercase tracking-widest py-3 px-6 hover:bg-secondary transition-colors"
            />
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 ${className}`}>
      {canBuy ? (
        <>
          <Link
            href={checkoutHref}
            onClick={() => track({ type: "checkout_start" })}
            className="text-secondary hover:underline"
            title={t("Purchase Artwork")}
          >
            <PriceUponRequest className="font-body-md" price={price} />
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href={checkoutHref}
              onClick={() => track({ type: "checkout_start" })}
              className="font-navigation text-small uppercase tracking-widest text-primary border-b border-primary hover:text-secondary hover:border-secondary transition-colors pb-0.5"
            >
              {t("Purchase Artwork")}
            </Link>
            <RequestPriceButton
              artworkSlug={slug}
              artworkTitle={title}
              artistName={artist ?? undefined}
              artworkImage={image}
              className="font-navigation text-small uppercase tracking-widest text-on-surface-variant hover:text-secondary border-b border-transparent hover:border-secondary transition-all pb-0.5"
            />
          </div>
        </>
      ) : (
        <>
          <PriceUponRequest className="font-body-md" price={price} />
          <RequestPriceButton
            artworkSlug={slug}
            artworkTitle={title}
            artistName={artist ?? undefined}
            artworkImage={image}
            className="font-navigation text-small uppercase tracking-widest text-secondary hover:text-primary border-b border-secondary/30 hover:border-primary transition-all pb-0.5"
          />
        </>
      )}
    </div>
  );
}
