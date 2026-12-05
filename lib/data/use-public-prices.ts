"use client";

import { useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";

/**
 * Prices for lists rendered in the browser. The database functions check the
 * admin's "show prices" switch, so while prices are hidden they return
 * nothing and no price is ever sent. Keyed by artwork / collection slug.
 */
function usePrices(fn: "public_artwork_prices" | "public_collection_prices_from", slugs: string[]) {
  const [prices, setPrices] = useState<Record<string, number>>({});
  const key = [...new Set(slugs.filter(Boolean))].sort().join(",");

  useEffect(() => {
    if (!key || !isSupabaseConfigured()) return;
    let cancelled = false;
    supabase.rpc(fn, { p_slugs: key.split(",") }).then(({ data }) => {
      if (cancelled || !data) return;
      setPrices(
        Object.fromEntries(
          (data as { slug: string; price_usd?: number; price_from?: number }[]).map((r) => [r.slug, Number(r.price_usd ?? r.price_from)]),
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [fn, key]);

  return prices;
}

export const usePublicPrices = (slugs: string[]) => usePrices("public_artwork_prices", slugs);
export const useCollectionPricesFrom = (slugs: string[]) => usePrices("public_collection_prices_from", slugs);

// The admin's switch itself, fetched once per page load and shared.
let showPricesPromise: Promise<boolean> | null = null;
function fetchShowPrices() {
  if (!isSupabaseConfigured()) return Promise.resolve(false);
  showPricesPromise ??= Promise.resolve(
    supabase.from("site_settings").select("show_prices").maybeSingle(),
  ).then(({ data }) => !!data?.show_prices, () => false);
  return showPricesPromise;
}

/** Whether artwork prices are shown publicly (false until known). */
export function useShowPrices(): boolean {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetchShowPrices().then((v) => {
      if (!cancelled) setShow(v);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return show;
}
