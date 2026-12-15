import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

// GET → the signed-in buyer's orders with shipping progress per artwork.
export async function GET(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceKey) return NextResponse.json({ error: "Not configured." }, { status: 501 });
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const caller = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: auth } = await caller.auth.getUser(token);
  if (!auth.user) return NextResponse.json({ error: "Your session has expired." }, { status: 401 });

  // The buyer's own orders, read as the buyer (row security keeps it to theirs).
  const { data, error } = await caller
    .from("orders")
    .select(
      "id, status, total_usd, shipping_usd, insurance_usd, created_at, " +
        "order_items(id, artwork_id, price_usd, shipping_choice, shipping_paid_usd, insurance_paid_usd, carrier, service, " +
        "tracking_code, tracking_url, tracking_status, shipped_at, delivered_at)",
    )
    .eq("buyer_id", auth.user.id)
    // Abandoned or cancelled checkouts are not orders to the buyer.
    .in("status", ["paid", "shipped", "delivered", "completed"])
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[orders/mine]", error.message);
    return NextResponse.json({ error: "Could not load your orders." }, { status: 500 });
  }
  type Item = { artwork_id: string } & Record<string, unknown>;
  const orders = (data ?? []) as unknown as ({ order_items: Item[] } & Record<string, unknown>)[];

  // A sold artwork is no longer public, so its title and picture are read
  // with the service role, only for artworks in this buyer's orders.
  const ids = [...new Set(orders.flatMap((o) => o.order_items.map((i) => i.artwork_id)))];
  const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: artworks, error: artError } = ids.length
    ? await db.from("artworks").select("id, title, slug, image_url").in("id", ids)
    : { data: [], error: null };
  if (artError) console.error("[orders/mine] artworks", artError.message);
  const byId = new Map((artworks ?? []).map((a) => [a.id as string, { title: a.title, slug: a.slug, image_url: a.image_url }]));

  return NextResponse.json({
    orders: orders.map((o) => ({
      ...o,
      order_items: o.order_items.map((i) => ({ ...i, artworks: byId.get(i.artwork_id) ?? null })),
    })),
  });
}
