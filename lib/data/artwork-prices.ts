import { unstable_cache } from "next/cache";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Public prices, read on the server only. The "show prices" switch (admin
 * dashboard → artworks tab) is checked inside the database function
 * public_artwork_prices(), so while prices are hidden this returns nothing
 * and no price ever reaches the page HTML or a network response.
 * Cached under the "artworks" tag; the admin switch busts it.
 */
async function fetchPublicPrices(slugs: string[]): Promise<Record<string, number>> {
  if (!slugs.length || !isSupabaseConfigured()) return {};
  const { data, error } = await supabase.rpc("public_artwork_prices", { p_slugs: slugs });
  if (error) {
    console.error("[Supabase] Failed to fetch public prices:", error.message);
    return {};
  }
  return Object.fromEntries((data ?? []).map((r) => [r.slug, Number(r.price_usd)]));
}

export const getPublicPrices = (slugs: string[]) =>
  unstable_cache(() => fetchPublicPrices(slugs), ["public-artwork-prices", [...slugs].sort().join(",")], {
    revalidate: 3600,
    tags: ["artworks"],
  })();

export async function getPublicPrice(slug: string): Promise<number | null> {
  return (await getPublicPrices([slug]))[slug] ?? null;
}
