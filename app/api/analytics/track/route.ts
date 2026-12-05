import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

// Anonymous first-party analytics. Country and city come from Vercel's
// request headers; the IP address itself is never stored.

const TYPES = new Set(["page_view", "artwork_view", "artist_view", "price_request", "add_to_cart", "checkout_start"]);
const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch/i;

const str = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return new NextResponse(null, { status: 204 });
  if (BOTS.test(req.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 204 });

  const body = await req.json().catch(() => null);
  const type = str(body?.type, 32);
  const visitorId = str(body?.visitorId, 64);
  if (!type || !TYPES.has(type) || !visitorId) return NextResponse.json({ error: "Bad event." }, { status: 400 });

  const city = req.headers.get("x-vercel-ip-city");
  let referrerHost: string | null = null;
  try {
    const host = body?.referrer ? new URL(body.referrer).hostname.replace(/^www\./, "") : null;
    const own = new URL(req.url).hostname.replace(/^www\./, "");
    referrerHost = host && host !== own ? host.slice(0, 100) : null;
  } catch {}

  const db = createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  await db.from("analytics_events").insert({
    type,
    visitor_id: visitorId,
    is_returning: body?.returning === true,
    path: str(body?.path, 300),
    artwork_slug: str(body?.artworkSlug),
    artwork_title: str(body?.artworkTitle),
    artist_slug: str(body?.artistSlug),
    artist_name: str(body?.artistName),
    country: str(req.headers.get("x-vercel-ip-country"), 2),
    city: city ? str(decodeURIComponent(city), 80) : null,
    referrer_host: referrerHost,
    utm_source: str(body?.utm?.source, 80),
    utm_medium: str(body?.utm?.medium, 80),
    utm_campaign: str(body?.utm?.campaign, 80),
  });
  // Keep the table small: now and then drop events older than 13 months.
  if (Math.random() < 0.002) await db.rpc("analytics_prune");
  return new NextResponse(null, { status: 204 });
}
