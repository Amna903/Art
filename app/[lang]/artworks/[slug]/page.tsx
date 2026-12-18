import { buttonClass } from "@/components/ui/Button";
import { PriceUponRequest } from "@/components/enquiry/PriceUponRequest";
import { TrackView } from "@/components/layout/AnalyticsTracker";
import { RequestPriceButton } from "@/components/enquiry/RequestPriceButton";
import { BuyArtworkButtons } from "@/components/enquiry/BuyArtworkButtons";
import { PAYMENTS_ENABLED } from "@/lib/features";
import { ZoomableImage } from "@/components/artwork/ZoomableImage";
import { SaveButton } from "@/components/artwork/SaveButton";
import { ShareButton } from "@/components/artwork/ShareButton";
import { CertificateButton } from "@/components/artwork/CertificateButton";
import { ReviewsSection } from "@/components/artwork/ReviewsSection";
import { getArtworkBySlug, getArtworksByArtistSlug } from "@/lib/sanity/queries";
import { getPublishedArtworkBySlug, listPublishedArtworks } from "@/lib/data/supabase-artists-cached";
import { getSaleDetails } from "@/lib/data/available-works";
import { getPublicPrice } from "@/lib/data/artwork-prices";
import { formatUsd } from "@/lib/i18n/translate";
import { ARTWORKS as STATIC_ARTWORKS } from "@/lib/data/content";
import { getArtistSlugByName } from "@/lib/data/artists";
import Link from "@/components/i18n/Link";
import Image from "next/image";
import { ArtworkImage } from "@/components/ui/ArtworkImage";
import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import type { Language } from "@/lib/i18n/config";
import type { Translator } from "@/lib/i18n/translate";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string; slug: string }> };

const FALLBACK = {
  title: "Ethereal Resilience",
  artist: "Adebayo Oluwaseun",
  medium: "Mixed Media on Canvas",
  year: "2024",
  image:
    "https://nu-artcollective.lovable.app/__l5e/assets-v1/dc981581-67cc-4c92-881e-bbb825d6b9c6/afr-street-lagos.jpg",
  imageAlt:
    "A large, stunning contemporary African oil painting featuring expressive, textured brushwork in a rich palette of deep earth tones and vibrant crimson. The artwork portrays a dignified figure in traditional yet modernized attire against a minimalist, light-mode gallery background.",
};

type RelatedWork = {
  slug: string;
  title: string;
  medium: string | null;
  image: string;
  /** The original upload, shown if the thumbnail (image) can't be loaded. */
  original?: string;
  imageAlt: string;
};

type ResolvedWork = {
  /** Database id; only for works managed in the dashboard. */
  id?: string;
  title: string;
  artist: string;
  artistSlug: string;
  medium: string;
  year: string;
  image: string;
  /** Smaller copy shown on the page (the original opens in the zoom view). */
  displayImage?: string;
  imageAlt: string;
  artistBio: string | null;
  artistStatement: string | null;
  relatedWorks: RelatedWork[];
  artistAvatar?: string | null;
  artistLocation?: string | null;
  artistTechnique?: string | null;
  /** Admin-assigned reference (e.g. NA-C1-001); also printed on the certificate. */
  referenceNumber?: string | null;
  dimensions?: string | null;
  provenance?: string | null;
  signature?: string | null;
};

/**
 * Priority: Sanity CMS → real Supabase self-service artwork → static fixture
 * → generic editorial placeholder, so a slug from any source resolves to its
 * actual content instead of always rendering the same placeholder piece.
 */
async function resolveArtwork(slug: string, lang: Language, t: Translator): Promise<ResolvedWork> {
  const cms = await getArtworkBySlug(slug);
  if (cms) {
    return {
      title: cms.title,
      artist: cms.artistName ?? FALLBACK.artist,
      artistSlug: cms.artistSlug || getArtistSlugByName(cms.artistName ?? FALLBACK.artist),
      medium: cms.medium ?? FALLBACK.medium,
      year: cms.year ? String(cms.year) : FALLBACK.year,
      image: cms.imageUrl ?? FALLBACK.image,
      imageAlt: cms.imageAlt ?? FALLBACK.imageAlt,
      artistBio: cms.artistBio,
      artistStatement: cms.artistStatement,
      relatedWorks: cms.artistSlug
        ? (await getArtworksByArtistSlug(cms.artistSlug))
            .filter((work) => work.slug !== slug)
            .slice(0, 3)
            .map((work) => ({
              slug: work.slug,
              title: work.title,
              medium: work.medium,
              image: work.imageUrl ?? FALLBACK.image,
              imageAlt: work.imageAlt ?? work.title,
            }))
        : [],
    };
  }

  const real = await getPublishedArtworkBySlug(slug, lang);
  if (real) {
    return {
      id: real.id,
      title: real.title,
      artist: real.artistName,
      artistSlug: real.artistSlug || getArtistSlugByName(real.artistName),
      medium: real.medium ?? FALLBACK.medium,
      year: real.year ? String(real.year) : FALLBACK.year,
      image: real.imageUrl,
      displayImage: real.thumbUrl ?? real.imageUrl,
      imageAlt: t("{title} by {artist}", { title: real.title, artist: real.artistName }),
      artistBio: real.artistBio,
      // The work's own story, shown above the artist's bio.
      artistStatement: real.description?.trim() || null,
      artistAvatar: real.artistAvatarUrl,
      artistLocation: [real.artistCity, real.artistCountry].filter(Boolean).join(", ") || null,
      artistTechnique: real.artistTechnique,
      dimensions: real.dimensions,
      referenceNumber: real.referenceNumber,
      provenance: real.artistCountry,
      signature: real.signature,
      relatedWorks: (await listPublishedArtworks({ lang, artistSlug: real.artistSlug, excludeSlug: slug, limit: 3 })).items
        .map((work) => ({
          slug: work.slug,
          title: work.title,
          medium: work.medium,
          image: work.thumbUrl ?? work.imageUrl,
          original: work.imageUrl,
          imageAlt: t("{title} by {artist}", { title: work.title, artist: work.artistName }),
        })),
    };
  }

  const staticWork = STATIC_ARTWORKS.find((w) => w.slug === slug);
  if (staticWork) {
    return {
      title: staticWork.title,
      artist: staticWork.artist,
      artistSlug: getArtistSlugByName(staticWork.artist),
      medium: staticWork.medium,
      year: String(staticWork.year),
      image: staticWork.image,
      imageAlt: staticWork.title,
      artistBio: null,
      artistStatement: null,
      relatedWorks: STATIC_ARTWORKS.filter((work) => work.artist === staticWork.artist && work.slug !== slug)
        .slice(0, 3)
        .map((work) => ({
          slug: work.slug,
          title: work.title,
          medium: work.medium,
          image: work.image,
          imageAlt: work.title,
        })),
    };
  }

  return {
    ...FALLBACK,
    imageAlt: t(FALLBACK.imageAlt),
    artistSlug: "adebayo-oluwaseun",
    artistBio: null,
    artistStatement: null,
    relatedWorks: [],
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { lang, t } = await getI18n(params);
  const resolved = await resolveArtwork(slug, lang, t);
  const title = `${resolved.title} | NUA-ARTE`;
  const description = [resolved.artist, t(resolved.medium), resolved.year].filter(Boolean).join(" · ");
  const images = resolved.image ? [{ url: resolved.image, alt: resolved.imageAlt }] : undefined;
  return {
    title,
    description,
    openGraph: { type: "article", title, description, images },
    twitter: { card: "summary_large_image", title, description, images: resolved.image ? [resolved.image] : undefined },
  };
}

export default async function ArtworkDetailPage({ params }: Props) {
  const { slug } = await params;
  const { lang, t } = await getI18n(params);
  const {
    id, title, artist, artistSlug, medium, year, image, displayImage, imageAlt, artistBio, artistStatement, relatedWorks,
    artistAvatar, artistLocation, artistTechnique, dimensions, referenceNumber, provenance, signature,
  } = await resolveArtwork(slug, lang, t);
  // null while prices are hidden (decided in the database, never sent).
  const [price, sale] = await Promise.all([getPublicPrice(slug), id ? getSaleDetails(id) : null]);
  // Delivery must be confirmed first: an enquiry instead of checkout.
  const requestOnly = sale?.is_listed === true && sale.purchase_mode === "request";

  // Structured data for search engines (schema.org VisualArtwork). "<" is
  // escaped so a title can't close the script tag.
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: title,
    image: image || undefined,
    creator: { "@type": "Person", name: artist },
    artMedium: medium || undefined,
    dateCreated: year ? String(year) : undefined,
    size: dimensions || undefined,
    identifier: referenceNumber || undefined,
  }).replace(/</g, "\\u003c");

  return (
    <main className="max-w-container-max mx-auto px-gutter-page pt-24 md:pt-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <TrackView type="artwork_view" artworkSlug={slug} artworkTitle={title} artistSlug={artistSlug} artistName={artist} />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
        <div className="lg:col-span-7 flex flex-col gap-6 relative gallery-lighting p-4">
          <div className="relative">
            <ZoomableImage src={image} displaySrc={displayImage} alt={imageAlt} />
            <SaveButton artworkSlug={slug} artworkTitle={title} artistName={artist} artworkImage={image} />
          </div>
          {sale?.detail_image_url && (
            <ZoomableImage src={sale.detail_image_url} alt={t("Detail of {title}", { title })} />
          )}
          {relatedWorks.length > 0 && (
            <div className="flex gap-4">
              {relatedWorks.map((work) => (
                <Link
                  key={work.slug}
                  href={`/artworks/${work.slug}`}
                  className="relative block w-24 h-24 border border-outline/20 hover:border-secondary transition-colors"
                >
                  <ArtworkImage fill sizes="96px" className="object-contain" alt={work.imageAlt} src={work.image} fallbackSrc={work.original} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 flex flex-col pt-4 lg:pt-0 sticky top-32">
          <nav className="flex gap-2 text-label-caps font-label-caps uppercase text-on-surface-variant mb-4">
            <a href="#">{t("Discover")}</a> / <a href="#">{t("Paintings")}</a>
          </nav>
          <h1 className="font-headline-md text-headline-md mb-2">{title}</h1>
          <div className="flex items-center gap-4 mb-8 red-thread thread-h">
            <Link
              href={`/artists/${artistSlug}`}
              className="font-body-lg text-body-lg text-secondary hover:underline transition-colors font-semibold"
            >
              {artist}
            </Link>
            {artistLocation && (
              <>
                <span className="text-on-surface-variant">•</span>
                <span className="font-label-caps text-label-caps uppercase tracking-widest">{artistLocation}</span>
              </>
            )}
          </div>

          {/* Artist card — the first thing a visitor sees after scanning a QR
              label (nua-arte.com/q/<id> redirects here): who made the work,
              where they come from, and a way into the rest of their work. */}
          {(artistBio || artistAvatar) && (
            <section className="mb-10 p-5 border border-outline/10 bg-surface-container-lowest">
              <p className="font-label-caps text-label-caps uppercase text-on-surface-variant mb-4">{t("About the artist")}</p>
              <div className="flex items-start gap-4">
                {artistAvatar && (
                  <div className="relative w-16 h-16 shrink-0 overflow-hidden bg-surface-container">
                    <Image src={artistAvatar} alt={artist} fill sizes="64px" className="object-cover" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-body-lg text-body-lg font-semibold">{artist}</p>
                  {artistLocation && <p className="text-sm text-on-surface-variant">{artistLocation}</p>}
                  {artistTechnique && <p className="text-sm text-on-surface-variant">{t(artistTechnique)}</p>}
                </div>
              </div>
              {artistBio && <p className="mt-4 text-base leading-relaxed line-clamp-6">{artistBio}</p>}
              <Link
                href={`/artists/${artistSlug}`}
                className="mt-5 inline-block w-full text-center border border-primary/20 py-3 font-navigation text-navigation uppercase tracking-widest hover:border-secondary hover:text-secondary transition-colors"
              >
                {t("Explore this artist’s artwork")}
              </Link>
            </section>
          )}

          <div className="grid grid-cols-2 gap-y-6 gap-x-4 mb-10 pb-10 border-b border-outline/10">
            <div>
              <p className="font-label-caps text-label-caps uppercase text-on-surface-variant mb-1">{t("Year")}</p>
              <p className="font-body-md text-body-md">{year}</p>
            </div>
            <div>
              <p className="font-label-caps text-label-caps uppercase text-on-surface-variant mb-1">{t("Medium")}</p>
              <p className="font-body-md text-body-md">{t(medium)}</p>
            </div>
            <div>
              <p className="font-label-caps text-label-caps uppercase text-on-surface-variant mb-1">{t("Dimensions")}</p>
              <p className="font-body-md text-body-md">{dimensions || "—"}</p>
            </div>
            <div>
              <p className="font-label-caps text-label-caps uppercase text-on-surface-variant mb-1">{t("Stock")}</p>
              <p className="font-body-md text-body-md text-secondary">{t("Unique Piece (1 available)")}</p>
            </div>
            {referenceNumber ? (
              <div className="col-span-2">
                <p className="font-label-caps text-label-caps uppercase text-on-surface-variant mb-1">{t("Reference")}</p>
                <p className="font-body-md text-body-md font-mono tracking-wider">{referenceNumber}</p>
              </div>
            ) : null}
          </div>

          <div className="mb-10">
            <div className="mb-6">
              {price !== null && PAYMENTS_ENABLED && !requestOnly ? (
                <Link
                  href={`/checkout?artwork=${encodeURIComponent(slug)}`}
                  className="font-headline-sm text-headline-sm text-secondary hover:underline"
                  title={t("Purchase Artwork")}
                >
                  {formatUsd(price, lang)}
                </Link>
              ) : price !== null ? (
                <p className="font-headline-sm text-headline-sm text-secondary">{formatUsd(price, lang)}</p>
              ) : (
                <PriceUponRequest className="font-headline-sm text-headline-sm" />
              )}
            </div>
            <div className="flex flex-col gap-4">
              {price !== null && PAYMENTS_ENABLED && !requestOnly && (
                <BuyArtworkButtons slug={slug} title={title} artist={artist} price={price} buyLabel={sale?.is_listed ? t("Purchase this work") : undefined} />
              )}
              <RequestPriceButton
                artworkSlug={slug}
                artworkTitle={title}
                artistName={artist}
                artworkImage={image}
                className={buttonClass(price !== null && !requestOnly ? { full: true, variant: "secondary" } : { full: true })}
                label={requestOnly ? t("Request to purchase") : undefined}
              >
                {t("Request Price & Details")}
              </RequestPriceButton>
              <p className="text-xs text-on-surface-variant text-center">
                {sale?.shipping_note?.trim() || t("Ships insured from origin to the US and worldwide.")}{" "}
                <Link href="/shipping" className="underline hover:text-secondary">{t("Shipping")}</Link>
                {" · "}
                <Link href="/returns" className="underline hover:text-secondary">{t("Returns")}</Link>
              </p>
            </div>

          </div>

          <div className="flex flex-col gap-6">
            <div className="flex items-start gap-4 p-4 bg-surface-container-low border-l-2 border-secondary">
              <span className="material-symbols-outlined text-secondary">verified_user</span>
              <div>
                <p className="font-label-caps text-label-caps uppercase text-primary mb-1">{t("Collector Confidence")}</p>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {t("Includes a hand-signed Certificate of Authenticity. Insured global shipping in custom-built wooden crates.")}
                </p>
              </div>
            </div>
            <div className="flex gap-6 items-center">
              <ShareButton artworkTitle={title} artistName={artist} />
              <CertificateButton
                artworkTitle={title}
                artworkImage={displayImage ?? image}
                artistName={artist}
                provenance={provenance}
                medium={t(medium)}
                dimensions={dimensions}
                year={year}
                signature={signature}
                referenceNumber={referenceNumber}
                artistBio={artistBio}
                artistSlug={artistSlug}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="h-section-gap" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter pb-section-gap">
        <div className="lg:col-span-8 red-thread thread-v">
          <h3 className="font-label-caps text-label-caps uppercase text-on-surface-variant mb-6">
            {t("Artist Statement")}
          </h3>
          <p className="font-headline-sm text-headline-sm leading-snug mb-8">
            {artistStatement || artistBio || t("The artist has not shared a statement yet.")}
          </p>
          {artistBio && artistStatement && (
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">{artistBio}</p>
          )}
        </div>
        <div className="lg:col-span-4 flex flex-col gap-8 bg-surface-container-lowest p-8 border border-outline/5">
          <ReviewsSection artworkSlug={slug} />
        </div>
      </div>
    </main>
  );
}
