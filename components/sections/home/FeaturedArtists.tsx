import { ARTWORKS } from "@/lib/data/content";
import { getArtistSlugByName } from "@/lib/data/artists";
import { getCountryBySlug } from "@/lib/data/africa";
import { listPublishedArtworks } from "@/lib/data/supabase-artists-cached";
import type { Language } from "@/lib/i18n/config";
import { FeaturedArtistsCarousel, type FeaturedCard } from "./FeaturedArtistsCarousel";

export async function FeaturedArtists({ lang = "en" }: { lang?: Language }) {
  // One published artwork per artist — homepage shows works, not portraits
  // (sales brief §01). Artist name under each card still links to their profile.
  const { items } = await listPublishedArtworks({ lang, limit: 48 });

  const seen = new Set<string>();
  const fromCatalogue: FeaturedCard[] = [];
  for (const work of items) {
    if (!work.artistSlug || seen.has(work.artistSlug)) continue;
    seen.add(work.artistSlug);
    fromCatalogue.push({
      artistSlug: work.artistSlug,
      artistName: work.artistName,
      artworkSlug: work.slug,
      artworkTitle: work.title,
      country: getCountryBySlug(work.artistCountry ?? work.country ?? "")?.name
        ?? work.artistCountry
        ?? work.country
        ?? "Africa",
      image: work.thumbUrl ?? work.imageUrl,
    });
    if (fromCatalogue.length >= 6) break;
  }

  const cards: FeaturedCard[] =
    fromCatalogue.length > 0
      ? fromCatalogue
      : ARTWORKS.slice(0, 6).map((work) => ({
          artistSlug: getArtistSlugByName(work.artist),
          artistName: work.artist,
          artworkSlug: work.slug,
          artworkTitle: work.title,
          country: work.country,
          image: work.image,
        }));

  return (
    <section className="bg-surface-container-low py-section-gap px-gutter-page overflow-hidden">
      <div className="max-w-container-max mx-auto">
        <FeaturedArtistsCarousel cards={cards} />
      </div>
    </section>
  );
}
