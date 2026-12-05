import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

// Shared by Buy Now (/api/checkout/quote) and the basket (/api/checkout/cart).
// Every price comes from the database (the admin-confirmed enquiry, or the
// artwork's listed price while prices are public), never the browser.
// Writes run as service_role because buyers can't update enquiries/artworks
// under RLS — the caller's identity is verified first.

// Stripe's minimum Checkout Session lifetime. While a session is open its
// artworks count as reserved, so nobody else can start paying for them.
const RESERVATION_MINUTES = 30;

type Result = { url: string } | { error: string; status: number };

/**
 * What the buyer is paying for: admin quotes (price from the enquiry) and/or
 * artworks at their listed price (price read here from the database, and only
 * while the admin shows prices publicly).
 */
export type CheckoutRequest = { quoteTokens?: unknown; artworkSlugs?: unknown };

const strings = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && !!x))] : []);

export async function startCheckout(req: Request, request: CheckoutRequest, cancelPath: string): Promise<Result> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const currency = (process.env.STRIPE_CURRENCY || "usd").toLowerCase();
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!url || !anonKey || !serviceKey || !stripeKey) return { error: "Checkout is not configured yet.", status: 501 };
  if (!token) return { error: "Please sign in to complete your purchase.", status: 401 };

  const tokens = strings(request.quoteTokens);
  const listedSlugs = strings(request.artworkSlugs);
  if (!tokens.length && !listedSlugs.length) return { error: "Your basket is empty.", status: 400 };

  const caller = createClient<Database>(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: auth } = await caller.auth.getUser(token);
  if (!auth.user) return { error: "Your session has expired.", status: 401 };
  const buyerId = auth.user.id;
  const db = createClient(url, serviceKey);

  const { data: enquiries } = tokens.length
    ? await db.from("enquiries")
      .select("id, artwork_slug, artwork_title, quoted_price, quote_token_expires_at, status, user_id")
      .in("quote_token", tokens)
    : { data: [] };
  const now = new Date();
  const valid = (enquiries || []).filter((e) =>
    e.user_id === buyerId && e.status === "quoted" && e.quoted_price && e.quote_token_expires_at && new Date(e.quote_token_expires_at) > now);
  if (valid.length !== tokens.length) {
    return { error: "One or more quotes are unavailable, expired or belong to another account.", status: 400 };
  }

  // Listed prices are sold only while the admin shows prices publicly.
  if (listedSlugs.length) {
    const { data: settings } = await db.from("site_settings").select("show_prices").maybeSingle();
    if (!settings?.show_prices) return { error: "This artwork is available on request only. Please request the price.", status: 409 };
  }

  const quotedSlugs = valid.map((e) => e.artwork_slug);
  const allSlugs = [...new Set([...quotedSlugs, ...listedSlugs])];
  if (allSlugs.length !== quotedSlugs.length + listedSlugs.length) {
    return { error: "The same artwork is in your basket twice.", status: 400 };
  }
  const { data: artworks } = await db.from("artworks").select("id, slug, title, artist_id, status, price_usd").in("slug", allSlugs);
  const bySlug = new Map((artworks || []).map((a) => [a.slug, a]));
  type Line = { title: string; price: number; enquiryId: string | null; artwork: { id: string; artist_id: string; status: string } | undefined };
  const items: Line[] = [
    ...valid.map((e) => ({ title: e.artwork_title, price: Number(e.quoted_price), enquiryId: e.id as string | null, artwork: bySlug.get(e.artwork_slug) })),
    ...listedSlugs.map((slug) => {
      const a = bySlug.get(slug);
      return { title: a?.title ?? "Artwork", price: Number(a?.price_usd ?? 0), enquiryId: null, artwork: a };
    }),
  ];
  const unavailable = items.find((i) => !i.artwork || i.artwork.status !== "published" || !(i.price > 0));
  if (unavailable) return { error: `"${unavailable.title}" is no longer available.`, status: 409 };
  const artworkIds = items.map((i) => i.artwork!.id);

  // Drop this buyer's own abandoned attempts for these pieces, then refuse if
  // anyone else currently has one of them open in Stripe.
  const since = new Date(now.getTime() - RESERVATION_MINUTES * 60_000).toISOString();
  const { data: openItems } = await db.from("order_items")
    .select("artwork_id, orders!inner(id, buyer_id, status, created_at, stripe_checkout_session_id)")
    .in("artwork_id", artworkIds).eq("orders.status", "pending");
  const mine = new Map<string, string | null>();
  for (const row of (openItems || []) as unknown as { orders: { id: string; buyer_id: string; created_at: string; stripe_checkout_session_id: string | null } }[]) {
    if (row.orders.buyer_id === buyerId) mine.set(row.orders.id, row.orders.stripe_checkout_session_id);
    else if (row.orders.created_at > since) return { error: "Another collector is currently checking out one of these pieces. Please try again shortly.", status: 409 };
  }
  if (mine.size) {
    // Close the old Stripe pages so the buyer can't pay for both attempts.
    await Promise.all([...mine.values()].filter(Boolean).map((id) =>
      fetch(`https://api.stripe.com/v1/checkout/sessions/${id}/expire`, { method: "POST", headers: { Authorization: `Bearer ${stripeKey}` } })));
    // enquiry_id is UNIQUE — release it or the replacement order can't be created.
    await db.from("orders").update({ status: "cancelled", enquiry_id: null }).in("id", [...mine.keys()]);
  }

  const total = items.reduce((sum, i) => sum + i.price, 0);
  const { data: order, error: orderError } = await db.from("orders")
    .insert({ buyer_id: buyerId, total_usd: total, enquiry_id: items.length === 1 ? items[0].enquiryId : null })
    .select("id").single();
  if (orderError || !order) return { error: "Could not start your order.", status: 500 };
  const { error: itemError } = await db.from("order_items").insert(items.map((i) => ({
    order_id: order.id, artwork_id: i.artwork!.id, artist_id: i.artwork!.artist_id, price_usd: i.price,
  })));
  if (itemError) {
    await db.from("orders").delete().eq("id", order.id);
    return { error: "Could not add the artworks to your order.", status: 500 };
  }
  const enquiryIds = items.map((i) => i.enquiryId).filter((id): id is string => !!id);
  if (enquiryIds.length) await db.from("enquiries").update({ checkout_order_id: order.id }).in("id", enquiryIds);

  const origin = new URL(req.url).origin;
  const form = new URLSearchParams({
    mode: "payment",
    success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${cancelPath}`,
    expires_at: String(Math.floor(now.getTime() / 1000) + RESERVATION_MINUTES * 60 + 60),
    "metadata[order_id]": order.id,
  });
  if (auth.user.email) form.set("customer_email", auth.user.email);
  // Carriers need a phone number for delivery (EasyPost labels).
  form.set("phone_number_collection[enabled]", "true");
  // e.g. "GB,FR,US" — when set, Stripe collects a shipping address for those countries.
  (process.env.STRIPE_SHIPPING_COUNTRIES || "").split(",").map((c) => c.trim().toUpperCase()).filter(Boolean)
    .forEach((c, n) => form.set(`shipping_address_collection[allowed_countries][${n}]`, c));
  items.forEach((i, n) => {
    form.set(`line_items[${n}][price_data][currency]`, currency);
    form.set(`line_items[${n}][price_data][product_data][name]`, i.title);
    form.set(`line_items[${n}][price_data][unit_amount]`, String(Math.round(i.price * 100)));
    form.set(`line_items[${n}][quantity]`, "1");
  });

  const stripe = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const session = await stripe.json();
  if (!stripe.ok || !session.url) {
    await db.from("orders").update({ status: "cancelled", enquiry_id: null }).eq("id", order.id);
    return { error: session.error?.message || "Could not start Stripe checkout.", status: 502 };
  }
  await db.from("orders").update({ stripe_checkout_session_id: session.id }).eq("id", order.id);
  return { url: session.url };
}
