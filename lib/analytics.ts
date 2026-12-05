"use client";

// Browser side of the first-party analytics (see /api/analytics/track).
// An anonymous random id in localStorage tells unique and returning visitors
// apart; nothing personal is sent. Visitors can opt out from the cookie notice.

const ID_KEY = "nua_vid";
const SEEN_KEY = "nua_seen"; // last activity, ms
const SESSION_KEY = "nua_session_returning";
const UTM_KEY = "nua_utm";
export const OPT_OUT_KEY = "nua_analytics_off";
const SESSION_GAP = 30 * 60 * 1000;

export type TrackEvent = {
  type: "page_view" | "artwork_view" | "artist_view" | "price_request" | "add_to_cart" | "checkout_start";
  artworkSlug?: string | null;
  artworkTitle?: string | null;
  artistSlug?: string | null;
  artistName?: string | null;
};

function visitor(): { id: string; returning: boolean } | null {
  try {
    if (localStorage.getItem(OPT_OUT_KEY) === "1" || navigator.webdriver) return null;
    if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return null;
    let id = localStorage.getItem(ID_KEY);
    const now = Date.now();
    let returning = sessionStorage.getItem(SESSION_KEY);
    if (returning === null) {
      // New session: returning if this browser was here in an earlier session.
      const last = Number(localStorage.getItem(SEEN_KEY) || 0);
      returning = id && last && now - last > SESSION_GAP ? "1" : "0";
      sessionStorage.setItem(SESSION_KEY, returning);
    }
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ID_KEY, id);
    }
    localStorage.setItem(SEEN_KEY, String(now));
    return { id, returning: returning === "1" };
  } catch {
    return null;
  }
}

/** Campaign tags from the landing URL, kept for the rest of the session. */
function utm(): Record<string, string> | undefined {
  try {
    const p = new URLSearchParams(location.search);
    const fresh = { source: p.get("utm_source"), medium: p.get("utm_medium"), campaign: p.get("utm_campaign") };
    if (fresh.source || fresh.campaign) sessionStorage.setItem(UTM_KEY, JSON.stringify(fresh));
    return JSON.parse(sessionStorage.getItem(UTM_KEY) || "null") ?? undefined;
  } catch {
    return undefined;
  }
}

export function track(event: TrackEvent) {
  if (typeof window === "undefined") return;
  const v = visitor();
  if (!v) return;
  const body = JSON.stringify({
    ...event,
    visitorId: v.id,
    returning: v.returning,
    path: location.pathname,
    referrer: document.referrer || null,
    utm: utm(),
  });
  try {
    fetch("/api/analytics/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {}
}
