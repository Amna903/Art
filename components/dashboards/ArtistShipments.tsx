"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import { trackingLabel } from "@/lib/tracking-label";

type Item = {
  id: string;
  created_at: string;
  carrier: string | null;
  service: string | null;
  tracking_code: string | null;
  tracking_url: string | null;
  label_url: string | null;
  tracking_status: string | null;
  artworks: { title: string } | null;
};

/**
 * The artist's sold works: once the gallery buys the label, the artist prints
 * it here, packs the work and hands it to the carrier at their pickup address.
 */
export function ArtistShipments({ userId }: { userId: string }) {
  const { t, formatShortDate } = useLanguage();
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    supabase
      .from("order_items")
      .select("id, created_at, carrier, service, tracking_code, tracking_url, label_url, tracking_status, artworks(title), orders!inner(status)")
      .eq("artist_id", userId)
      .in("orders.status", ["paid", "shipped", "delivered", "completed"])
      .order("created_at", { ascending: false })
      .then(({ data }) => setItems((data as unknown as Item[]) ?? []));
  }, [userId]);

  if (!items?.length) return null;

  return (
    <section className="border border-primary/10 p-6 space-y-4">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-secondary mb-1">{t("Sold works to ship")}</p>
        <p className="text-sm text-on-surface-variant">
          {t("When the gallery has bought the label, print it, attach it to the packed work and hand it to the carrier.")}
        </p>
      </div>
      <ul className="divide-y divide-primary/5 text-sm">
        {items.map((i) => (
          <li key={i.id} className="py-3 flex flex-wrap items-center gap-3">
            <span className="text-primary">{i.artworks?.title ?? t("Artwork")}</span>
            <span className="text-on-surface-variant text-xs">{formatShortDate(i.created_at)}</span>
            <span className="ml-auto flex flex-wrap items-center gap-3">
              {i.label_url ? (
                <>
                  <span className="text-on-surface-variant">
                    {i.tracking_status && <span className="mr-2 uppercase tracking-widest text-xs text-secondary">{t(trackingLabel(i.tracking_status))}</span>}
                    {i.carrier} {i.service} ·{" "}
                    {i.tracking_url ? (
                      <a href={i.tracking_url} target="_blank" rel="noreferrer" className="underline hover:text-secondary">{i.tracking_code}</a>
                    ) : (
                      i.tracking_code
                    )}
                  </span>
                  <a href={i.label_url} target="_blank" rel="noreferrer" className="text-xs uppercase tracking-widest underline text-secondary hover:text-primary">
                    {t("Print label")}
                  </a>
                </>
              ) : (
                <span className="text-on-surface-variant">{t("Waiting for the gallery to arrange shipping")}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
