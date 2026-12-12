import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { createShipment, easyPostKey, getShipment, type EasyPostAddress } from "@/lib/easypost";
import { insuranceFeeUsd } from "@/lib/shipping-insurance";
import { shippingLabel } from "@/lib/shipping-names";

// Checkout with shipping chosen by the buyer (the /checkout page):
//   1. checkoutSummary  — what's being bought, prices from the database.
//   2. checkoutRates    — live EasyPost options from each artist's pickup
//                         address to the buyer's address.
//   3. startCheckout    — re-checks the chosen rates with EasyPost and opens
//                         one Stripe payment for artworks + shipping
//                         (+ insurance). The label is bought at that rate once
//                         Stripe confirms payment (app/api/stripe/webhook).
// Every price comes from the database or EasyPost, never the browser. Writes
// run as service_role because buyers can't update enquiries/artworks under
// RLS; the caller's identity is verified first.

// Stripe's minimum Checkout Session lifetime. While a session is open its
// artworks count as reserved, so nobody else can start paying for them.
const RESERVATION_MINUTES = 30;

type Fail = { error: string; status: number };

/** What the buyer is paying for: admin quotes and/or artworks at their listed price. */
export type CheckoutRequest = { quoteTokens?: unknown; artworkSlugs?: unknown };

export type BuyerAddress = {
  name: string;
  email?: string | null;
  phone: string;
  street1: string;
  street2?: string | null;
  city: string;
  state?: string | null;
  zip?: string | null;
  country: string;
};

export type ShippingRate = { id: string; carrier: string; service: string; rate: number; days: number | null };
export type ItemShipping = { slug: string; shipmentId?: string; rates: ShippingRate[]; error?: string; addressWarning?: string | null };

type Artwork = {
  id: string; slug: string; title: string; artist_id: string; status: string; price_usd: number | null; image_url: string | null;
  reference_number: string | null;
  parcel_length_cm: number | null; parcel_width_cm: number | null; parcel_height_cm: number | null; parcel_weight_kg: number | null;
};
type Line = { slug: string; title: string; price: number; enquiryId: string | null; artwork: Artwork };
type Ctx = { db: SupabaseClient; buyerId: string; email: string | null; items: Line[] };

const strings = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && !!x))] : []);
const isFail = (v: unknown): v is Fail => !!v && typeof v === "object" && "error" in v;

/** Verifies the buyer and loads every artwork with its database price. */
async function resolve(req: Request, request: CheckoutRequest): Promise<Ctx | Fail> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!url || !anonKey || !serviceKey) return { error: "Checkout is not configured yet.", status: 501 };
  if (!token) return { error: "Please sign in to complete your purchase.", status: 401 };

  const tokens = strings(request.quoteTokens);
  const listedSlugs = strings(request.artworkSlugs);
  if (!tokens.length && !listedSlugs.length) return { error: "Your basket is empty.", status: 400 };

  const caller = createClient<Database>(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: auth } = await caller.auth.getUser(token);
  if (!auth.user) return { error: "Your session has expired.", status: 401 };
  const buyerId = auth.user.id;
  const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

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

  const quotedSlugs = valid.map((e) => e.artwork_slug as string);
  const allSlugs = [...new Set([...quotedSlugs, ...listedSlugs])];
  if (allSlugs.length !== quotedSlugs.length + listedSlugs.length) {
    return { error: "The same artwork is in your basket twice.", status: 400 };
  }
  const { data: artworks } = await db.from("artworks")
    .select("id, slug, title, artist_id, status, price_usd, image_url, reference_number, parcel_length_cm, parcel_width_cm, parcel_height_cm, parcel_weight_kg")
    .in("slug", allSlugs);
  const bySlug = new Map(((artworks || []) as Artwork[]).map((a) => [a.slug, a]));
  const raw = [
    ...valid.map((e) => ({ slug: e.artwork_slug as string, title: e.artwork_title as string, price: Number(e.quoted_price), enquiryId: e.id as string | null })),
    ...listedSlugs.map((slug) => ({ slug, title: bySlug.get(slug)?.title ?? "Artwork", price: Number(bySlug.get(slug)?.price_usd ?? 0), enquiryId: null })),
  ];
  const items: Line[] = [];
  for (const r of raw) {
    const artwork = bySlug.get(r.slug);
    if (!artwork || artwork.status !== "published" || !(r.price > 0)) return { error: `"${r.title}" is no longer available.`, status: 409 };
    items.push({ ...r, artwork });
  }
  return { db, buyerId, email: auth.user.email ?? null, items };
}

/** Step 1: the artworks and their prices, for the checkout page. */
export async function checkoutSummary(req: Request, request: CheckoutRequest) {
  const ctx = await resolve(req, request);
  if (isFail(ctx)) return ctx;
  return {
    email: ctx.email,
    items: ctx.items.map((i) => ({ slug: i.slug, title: i.title, price: i.price, image: i.artwork.image_url })),
  };
}

const COUNTRY = /^[A-Z]{2}$/;

function cleanAddress(a: Partial<BuyerAddress> | undefined): EasyPostAddress | null {
  const s = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  if (!a) return null;
  const out = {
    name: s(a.name), phone: s(a.phone, 40), email: s(a.email) || null,
    street1: s(a.street1), street2: s(a.street2) || null, city: s(a.city),
    state: s(a.state, 60) || null, zip: s(a.zip, 20) || null, country: s(a.country, 2).toUpperCase(),
  };
  if (!out.name || !out.phone || !out.street1 || !out.city || !COUNTRY.test(out.country)) return null;
  return out;
}

function allowedCountry(country: string) {
  const list = (process.env.STRIPE_SHIPPING_COUNTRIES || "").split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
  return !list.length || list.includes(country);
}

const shipmentTag = (buyerId: string, artworkId: string) => `nua:${buyerId}:${artworkId}`;

/** Step 2: live shipping options for each artwork to the buyer's address. */
export async function checkoutRates(req: Request, request: CheckoutRequest, address: Partial<BuyerAddress> | undefined) {
  const ctx = await resolve(req, request);
  if (isFail(ctx)) return ctx;
  if (!easyPostKey()) return { error: "Online shipping is not available yet. Please enquire about this artwork.", status: 501 };
  const to = cleanAddress(address);
  if (!to) return { error: "Please complete your name, phone, street, city and country.", status: 400 };
  if (!allowedCountry(to.country)) return { error: "We don't ship to this country online yet. Please enquire and we'll arrange delivery.", status: 400 };
  if (!to.email) to.email = ctx.email;

  const artistIds = [...new Set(ctx.items.map((i) => i.artwork.artist_id))];
  const { data: pickups } = await ctx.db.from("artist_pickup_addresses").select("*").in("user_id", artistIds);
  const pickupBy = new Map((pickups || []).map((p) => [p.user_id as string, p as EasyPostAddress]));

  const shipping: ItemShipping[] = await Promise.all(ctx.items.map(async (i): Promise<ItemShipping> => {
    const a = i.artwork;
    const from = pickupBy.get(a.artist_id);
    if (!from || !a.parcel_length_cm || !a.parcel_width_cm || !a.parcel_height_cm || !a.parcel_weight_kg) {
      return { slug: i.slug, rates: [], error: "Online shipping isn't set up for this artwork yet. Please enquire and we'll quote delivery." };
    }
    try {
      const shipment = await createShipment({
        from,
        to,
        parcel: { lengthCm: Number(a.parcel_length_cm), widthCm: Number(a.parcel_width_cm), heightCm: Number(a.parcel_height_cm), weightKg: Number(a.parcel_weight_kg) },
        item: { title: a.title, valueUsd: i.price, reference: a.reference_number },
        shipmentReference: shipmentTag(ctx.buyerId, a.id),
      });
      const rates = (shipment.rates ?? [])
        .filter((r) => r.currency?.toUpperCase() === "USD" && Number(r.rate) > 0)
        .map((r) => ({ id: r.id, carrier: r.carrier, service: r.service, rate: Number(r.rate), days: r.delivery_days }))
        .sort((x, y) => x.rate - y.rate);
      const check = shipment.to_address?.verifications?.delivery;
      return {
        slug: i.slug,
        shipmentId: shipment.id,
        rates,
        error: rates.length ? undefined : "No carrier can deliver this artwork to this address. Please check it, or enquire and we'll arrange delivery.",
        addressWarning: check && check.success === false ? "We couldn't verify this address. Please check it before paying." : null,
      };
    } catch (err) {
      console.error("[checkout] rates failed:", err);
      const message = err instanceof Error ? err.message : "";
      return {
        slug: i.slug,
        rates: [],
        error: /delivery address/i.test(message)
          ? "The carrier couldn't read this address. Please check street, city, state and postcode."
          : "We couldn't get shipping options right now. Please try again in a moment.",
      };
    }
  }));
  return { shipping };
}

export type ShippingChoice = { selections?: unknown; insure?: unknown };

/** Step 3: one Stripe payment for artworks + chosen shipping (+ insurance). */
export async function startCheckout(req: Request, request: CheckoutRequest, choice: ShippingChoice, cancelPath: string): Promise<{ url: string } | Fail> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const currency = (process.env.STRIPE_CURRENCY || "usd").toLowerCase();
  if (!stripeKey) return { error: "Checkout is not configured yet.", status: 501 };
  const ctx = await resolve(req, request);
  if (isFail(ctx)) return ctx;
  const { db, buyerId, items } = ctx;
  const insure = choice.insure === true;

  // Re-read every chosen option from EasyPost: the price, and that the
  // shipment was made for this buyer and artwork.
  const selections = (choice.selections && typeof choice.selections === "object" ? choice.selections : {}) as Record<string, { shipmentId?: unknown; rateId?: unknown }>;
  type Shipped = Line & { shipmentId: string; rateId: string; shipping: number; insurance: number; label: string; to: EasyPostAddress };
  const shipped: Shipped[] = [];
  try {
    for (const i of items) {
      const sel = selections[i.slug];
      if (typeof sel?.shipmentId !== "string" || typeof sel.rateId !== "string") return { error: `Please choose a shipping option for "${i.title}".`, status: 400 };
      const shipment = await getShipment(sel.shipmentId);
      const rate = (shipment.rates ?? []).find((r) => r.id === sel.rateId);
      if (shipment.reference !== shipmentTag(buyerId, i.artwork.id) || !rate || rate.currency?.toUpperCase() !== "USD" || !shipment.to_address) {
        return { error: "Your shipping options have expired. Please get them again.", status: 409 };
      }
      shipped.push({
        ...i,
        shipmentId: shipment.id,
        rateId: rate.id,
        shipping: Number(rate.rate),
        insurance: insure ? insuranceFeeUsd(i.price) : 0,
        label: shippingLabel(rate.carrier, rate.service),
        to: shipment.to_address,
      });
    }
  } catch (err) {
    console.error("[checkout] rate check failed:", err);
    return { error: "We couldn't confirm the shipping price. Please try again.", status: 502 };
  }
  const to = shipped[0].to;

  // Drop this buyer's own abandoned attempts for these pieces, then refuse if
  // anyone else currently has one of them open in Stripe.
  const now = new Date();
  const artworkIds = items.map((i) => i.artwork.id);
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

  const round = (n: number) => Math.round(n * 100) / 100;
  const artworksTotal = shipped.reduce((s, i) => s + i.price, 0);
  const shippingTotal = round(shipped.reduce((s, i) => s + i.shipping, 0));
  const insuranceTotal = round(shipped.reduce((s, i) => s + i.insurance, 0));
  // Same shape Stripe used to give us, so admin screens and labels read it as before.
  const buyer = {
    name: to.name,
    email: to.email || ctx.email,
    phone: to.phone,
    address: { line1: to.street1, line2: to.street2 ?? null, city: to.city, state: to.state ?? null, postal_code: to.zip ?? null, country: to.country },
  };
  const { data: order, error: orderError } = await db.from("orders")
    .insert({
      buyer_id: buyerId,
      total_usd: round(artworksTotal + shippingTotal + insuranceTotal),
      shipping_usd: shippingTotal,
      insurance_usd: insuranceTotal,
      shipping_address: buyer,
      enquiry_id: items.length === 1 ? items[0].enquiryId : null,
    })
    .select("id").single();
  if (orderError || !order) {
    console.error("[checkout] order insert failed:", orderError);
    return { error: "Could not start your order.", status: 500 };
  }
  const { error: itemError } = await db.from("order_items").insert(shipped.map((i) => ({
    order_id: order.id,
    artwork_id: i.artwork.id,
    artist_id: i.artwork.artist_id,
    price_usd: i.price,
    easypost_shipment_id: i.shipmentId,
    shipping_rate_id: i.rateId,
    shipping_choice: i.label,
    shipping_paid_usd: i.shipping,
    insurance_paid_usd: i.insurance,
  })));
  if (itemError) {
    console.error("[checkout] item insert failed:", itemError);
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
  if (buyer.email) form.set("customer_email", buyer.email);
  let n = 0;
  const line = (name: string, amount: number, description?: string) => {
    form.set(`line_items[${n}][price_data][currency]`, currency);
    form.set(`line_items[${n}][price_data][product_data][name]`, name.slice(0, 250));
    if (description) form.set(`line_items[${n}][price_data][product_data][description]`, description.slice(0, 500));
    form.set(`line_items[${n}][price_data][unit_amount]`, String(Math.round(amount * 100)));
    form.set(`line_items[${n}][quantity]`, "1");
    n++;
  };
  for (const i of shipped) line(i.title, i.price);
  for (const i of shipped) line(`Shipping: ${i.label}`, i.shipping, `${i.title} → ${to.city}, ${to.country}`);
  if (insuranceTotal > 0) line("Shipping insurance", insuranceTotal, "Covers loss or damage in transit");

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
