// Server-side reads for Available Works and Exhibition Photos. Until the
// 20261208010000 migration is applied every read returns nothing, which keeps
// both pages out of the menu.
import { unstable_cache } from "next/cache";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import type { Language } from "@/lib/i18n/config";
import { localized } from "@/lib/i18n/content";
import { getPublishedArtworksByIds, type SupabaseArtwork } from "@/lib/data/supabase-artists";

type Tables = Database["public"]["Tables"];
export type ExhibitionEvent = Tables["exhibition_events"]["Row"];
export type ExhibitionPhoto = Tables["exhibition_photos"]["Row"];
export type AvailableRow = Tables["available_works"]["Row"];

const TAGS = ["artworks", "collections", "exhibitions"];

export type WorksFilter = { kind: "exhibition" | "collection"; slug: string; label: string };
export const filterHref = (f: Pick<WorksFilter, "kind" | "slug">) => `/available-works/${f.kind}/${f.slug}`;

async function fetchEvents(): Promise<ExhibitionEvent[]> {
  if (!isSupabaseConfigured()) return [];
  const { data, error } = await supabase.from("exhibition_events").select("*").order("event_date", { ascending: false });
  if (error) console.error("[Supabase] exhibition_events:", error.message);
  return data ?? [];
}

/** Exhibitions (newest first), then collections in natural order (1, 2 … 10). */
async function fetchFilters(lang: Language): Promise<WorksFilter[]> {
  if (!isSupabaseConfigured()) return [];
  const [events, { data: collections }] = await Promise.all([
    fetchEvents(),
    supabase.from("collections").select("slug, title, translations"),
  ]);
  return [
    ...events.map((e) => ({ kind: "exhibition" as const, slug: e.slug, label: e.menu_label })),
    ...(collections ?? [])
      .sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }))
      .map((c) => ({ kind: "collection" as const, slug: c.slug, label: localized(c.translations, "title", lang, c.title) })),
  ];
}

export type SiteMenu = { filters: WorksFilter[]; hasWorks: boolean; hasPhotos: boolean };

/** What the header shows: each page appears once it has something on it. */
export const getSiteMenu = (lang: Language): Promise<SiteMenu> =>
  unstable_cache(
    async () => {
      if (!isSupabaseConfigured()) return { filters: [], hasWorks: false, hasPhotos: false };
      const [filters, works, photos] = await Promise.all([
        fetchFilters(lang),
        supabase.from("available_works").select("artwork_id").eq("is_listed", true).limit(1),
        supabase.from("exhibition_photos").select("id").limit(1),
      ]);
      return { filters, hasWorks: !!works.data?.length, hasPhotos: !!photos.data?.length };
    },
    ["site-menu", lang],
    { revalidate: 3600, tags: TAGS },
  )();

export type AvailableWork = SupabaseArtwork & {
  detailImageUrl: string | null;
  purchaseMode: AvailableRow["purchase_mode"];
  shippingNote: string | null;
};

/**
 * Listed works that are still published, optionally for one exhibition or
 * collection. Null when that exhibition or collection does not exist. Cached
 * for a minute only: a sale marks the work "sold" without clearing caches.
 */
export const getAvailableWorks = (
  lang: Language,
  filter?: { kind: string; slug: string },
): Promise<AvailableWork[] | null> =>
  unstable_cache(
    async () => {
      if (!isSupabaseConfigured()) return filter ? null : [];
      let query = supabase.from("available_works").select("*").eq("is_listed", true).order("created_at", { ascending: true });
      if (filter?.kind === "exhibition") {
        const { data } = await supabase.from("exhibition_events").select("id").eq("slug", filter.slug).maybeSingle();
        if (!data) return null;
        query = query.contains("event_ids", [data.id]);
      } else if (filter) {
        const { data } = await supabase.from("collections").select("id").eq("slug", filter.slug).maybeSingle();
        if (!data) return null;
        const { data: links } = await supabase.from("collection_artworks").select("artwork_id").eq("collection_id", data.id);
        if (!links?.length) return [];
        query = query.in("artwork_id", links.map((l) => l.artwork_id));
      }
      const { data: rows, error } = await query;
      if (error) console.error("[Supabase] available_works:", error.message);
      if (!rows?.length) return [];
      const byId = new Map((await getPublishedArtworksByIds(rows.map((r) => r.artwork_id), lang)).map((a) => [a.id, a]));
      return rows.flatMap((r) => {
        const work = byId.get(r.artwork_id);
        return work
          ? [{ ...work, detailImageUrl: r.detail_image_url, purchaseMode: r.purchase_mode, shippingNote: r.shipping_note?.trim() || null }]
          : [];
      });
    },
    ["available-works", lang, filter?.kind ?? "", filter?.slug ?? ""],
    { revalidate: 60, tags: TAGS },
  )();

/** Sale details of one work for its own page; null when none were entered. */
export const getSaleDetails = (artworkId: string): Promise<AvailableRow | null> =>
  unstable_cache(
    async () => {
      if (!isSupabaseConfigured()) return null;
      const { data } = await supabase.from("available_works").select("*").eq("artwork_id", artworkId).maybeSingle();
      return data;
    },
    ["available-work", artworkId],
    { revalidate: 3600, tags: ["artworks"] },
  )();

export type EventWithPhotos = ExhibitionEvent & { photos: ExhibitionPhoto[] };

/** Events that have photos, newest first; each with its lead photo first. */
export const getEventsWithPhotos = unstable_cache(
  async (): Promise<EventWithPhotos[]> => {
    const events = await fetchEvents();
    if (!events.length) return [];
    const { data } = await supabase
      .from("exhibition_photos")
      .select("*")
      .order("is_lead", { ascending: false })
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    return events
      .map((e) => ({ ...e, photos: (data ?? []).filter((p) => p.event_id === e.id) }))
      .filter((e) => e.photos.length > 0);
  },
  ["events-with-photos"],
  { revalidate: 3600, tags: ["exhibitions"] },
);
