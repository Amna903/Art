import { unstable_cache } from "next/cache";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Press coverage shown on /press — kept separate from the Journal (our own
 * stories). Admins manage it from the dashboard's "press" tab (table
 * press_items). Until the first item is added, the page shows the sample
 * entries from the design draft, labelled as samples.
 */

export const PRESS_KINDS = ["interview", "article", "exhibition", "listing", "video"] as const;
export type PressKind = (typeof PRESS_KINDS)[number];

export type PressItem = {
  title: string;
  outlet: string;
  kind: PressKind;
  /** ISO date (YYYY-MM-DD). */
  date?: string | null;
  url: string;
  summary?: string | null;
  image?: string | null;
  featured?: boolean;
  sample?: boolean;
};

const SAMPLE_ITEMS: PressItem[] = [
  {
    title: "A closer look at NUA-ARTE",
    outlet: "Publication name",
    kind: "article",
    url: "#",
    summary: "A short introduction to the featured story.",
    featured: true,
    sample: true,
  },
  { title: "In conversation with Anané Vega", outlet: "Art Magazine", kind: "interview", url: "#", sample: true },
  { title: "Inside Unseen, Unheard at Le Bain", outlet: "Culture Publication", kind: "exhibition", url: "#", sample: true },
  { title: "NUA-ARTE during Miami Art Week", outlet: "Event Guide", kind: "listing", url: "#", sample: true },
];

/** Where "Contact NUA-ARTE" on the Press page points. */
export const PRESS_CONTACT_HREF = "mailto:nuarte51@gmail.com?subject=Press%20inquiry";

async function fetchPressItems(): Promise<PressItem[]> {
  if (!isSupabaseConfigured()) return SAMPLE_ITEMS;
  try {
    const { data, error } = await supabase
      .from("press_items")
      .select("*")
      .order("published_on", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) {
      console.error("[Supabase] Failed to fetch press items:", error.message);
      return SAMPLE_ITEMS;
    }
    if (!data?.length) return SAMPLE_ITEMS;
    return data.map((r) => ({
      title: r.title,
      outlet: r.outlet,
      kind: (PRESS_KINDS as readonly string[]).includes(r.kind) ? (r.kind as PressKind) : "article",
      date: r.published_on,
      url: r.url,
      summary: r.summary,
      image: r.image_url,
      featured: r.is_featured,
    }));
  } catch (err) {
    console.error("[Supabase] Failed to fetch press items:", err);
    return SAMPLE_ITEMS;
  }
}

export const getPressItems = unstable_cache(fetchPressItems, ["press-items"], { revalidate: 3600, tags: ["press"] });

/** Returns the YouTube video id for a watch/share/embed URL, or null. */
export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}
