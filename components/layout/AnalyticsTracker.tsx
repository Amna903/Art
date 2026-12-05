"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track, type TrackEvent } from "@/lib/analytics";

/** One page_view per route change. Renders nothing. */
export function AnalyticsTracker() {
  const pathname = usePathname();
  useEffect(() => {
    track({ type: "page_view" });
  }, [pathname]);
  return null;
}

/** Put on a page to record a view of an artwork or artist. */
export function TrackView(props: TrackEvent) {
  const key = JSON.stringify(props);
  useEffect(() => {
    track(JSON.parse(key));
  }, [key]);
  return null;
}
