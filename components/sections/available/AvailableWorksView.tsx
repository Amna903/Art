import Link from "@/components/i18n/Link";
import { ArtworkImage } from "@/components/ui/ArtworkImage";
import { buttonClass } from "@/components/ui/Button";
import { PriceUponRequest } from "@/components/enquiry/PriceUponRequest";
import { RequestPriceButton } from "@/components/enquiry/RequestPriceButton";
import { filterHref, getSiteMenu, type AvailableWork, type WorksFilter } from "@/lib/data/available-works";
import { getPublicPrices } from "@/lib/data/artwork-prices";
import { PAYMENTS_ENABLED } from "@/lib/features";
import { getT } from "@/lib/i18n/server";
import type { Language } from "@/lib/i18n/config";

/** Available Works: the whole list, or one exhibition's or collection's. */
export async function AvailableWorksView({ lang, works, active }: { lang: Language; works: AvailableWork[]; active?: WorksFilter }) {
  const [t, menu, prices] = await Promise.all([getT(lang), getSiteMenu(lang), getPublicPrices(works.map((w) => w.slug))]);
  const chip = (on: boolean) =>
    `shrink-0 whitespace-nowrap border px-4 py-2.5 text-sm transition-colors ${
      on ? "border-primary bg-primary text-on-primary" : "border-primary/20 hover:border-secondary hover:text-secondary"
    }`;

  return (
    <div className="max-w-container-max mx-auto px-gutter-page pt-28 pb-section-gap">
      <header className="mb-10 max-w-3xl">
        {active && <p className="font-label-caps text-label-caps uppercase text-secondary mb-4">{t("Available Works")}</p>}
        <h1 className="font-headline-md text-headline-md mb-4">{active ? t(active.label) : t("Available Works")}</h1>
        <p className="font-body-lg text-on-surface-variant">
          {t("Original works from our exhibitions and collections, available to collect now.")}
        </p>
      </header>

      <nav aria-label={t("Filter works")} className="mb-12 flex gap-2 overflow-x-auto pb-2 md:flex-wrap">
        <Link href="/available-works" aria-current={active ? undefined : "page"} className={chip(!active)}>
          {t("All")}
        </Link>
        {menu.filters.map((f) => {
          const on = active?.kind === f.kind && active.slug === f.slug;
          return (
            <Link key={filterHref(f)} href={filterHref(f)} aria-current={on ? "page" : undefined} className={chip(on)}>
              {t(f.label)}
            </Link>
          );
        })}
      </nav>

      {works.length === 0 ? (
        <p className="border-t border-primary/10 py-20 text-center font-body-lg text-on-surface-variant">
          {t("No works are available here at the moment.")}
        </p>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-gutter gap-y-16">
          {works.map((w) => {
            const price = prices[w.slug];
            const href = `/artworks/${w.slug}`;
            const alt = t("{title} by {artist}", { title: w.title, artist: w.artistName });
            return (
              <li key={w.id} className="flex flex-col">
                <Link href={href} className="mb-6 flex h-[22rem] gap-2 sm:h-[26rem]">
                  <span className="relative block flex-[2] bg-surface-container">
                    <ArtworkImage fill sizes="(max-width: 768px) 66vw, 33vw" className="object-contain p-3" alt={alt} src={w.thumbUrl ?? w.imageUrl} fallbackSrc={w.imageUrl} />
                  </span>
                  {w.detailImageUrl && (
                    <span className="relative block flex-1 overflow-hidden bg-surface-container">
                      <ArtworkImage fill sizes="(max-width: 768px) 33vw, 17vw" className="object-cover" alt={t("Detail of {title}", { title: w.title })} src={w.detailImageUrl} />
                    </span>
                  )}
                </Link>
                <div className="flex items-start justify-between gap-6">
                  <div className="min-w-0">
                    <h2 className="font-headline-sm text-headline-sm">
                      <Link href={href} className="hover:text-secondary transition-colors">{w.title}</Link>
                    </h2>
                    <Link href={`/artists/${w.artistSlug}`} className="font-body-md text-on-surface-variant hover:text-secondary">
                      {w.artistName}
                    </Link>
                  </div>
                  {w.purchaseMode === "purchase" && price !== undefined && PAYMENTS_ENABLED ? (
                    <Link
                      href={`/checkout?artwork=${encodeURIComponent(w.slug)}`}
                      className="shrink-0 pt-1 font-body-lg text-secondary hover:underline"
                      title={t("Purchase Artwork")}
                    >
                      <PriceUponRequest price={price} />
                    </Link>
                  ) : (
                    <PriceUponRequest className="shrink-0 pt-1 font-body-lg" price={price} />
                  )}
                </div>
                <div className="mt-3 mb-6 space-y-1 text-sm text-on-surface-variant">
                  {w.dimensions && <p>{w.dimensions}</p>}
                  <p>{w.shippingNote ?? t("Ships insured from origin to the US and worldwide.")}</p>
                </div>
                <div className="mt-auto flex flex-col gap-3">
                  {w.purchaseMode === "purchase" && price !== undefined && PAYMENTS_ENABLED ? (
                    <>
                      <Link href={`/checkout?artwork=${encodeURIComponent(w.slug)}`} className={buttonClass({ full: true })}>
                        {t("Purchase this work")}
                      </Link>
                      <RequestPriceButton
                        artworkSlug={w.slug}
                        artworkTitle={w.title}
                        artistName={w.artistName}
                        artworkImage={w.thumbUrl ?? w.imageUrl}
                        className="font-navigation text-small uppercase tracking-widest text-on-surface-variant hover:text-secondary self-center border-b border-transparent hover:border-secondary transition-all pb-0.5"
                      />
                    </>
                  ) : (
                    <RequestPriceButton
                      artworkSlug={w.slug}
                      artworkTitle={w.title}
                      artistName={w.artistName}
                      artworkImage={w.thumbUrl ?? w.imageUrl}
                      className={buttonClass({ full: true })}
                      label={t("Request to purchase")}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
