import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

// GET → the signed-in buyer's orders with shipping progress per artwork.
// Read with the service role because a sold artwork is no longer public, so
// the buyer could not otherwise see the title and picture of what they bought.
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

  const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await db
    .from("orders")
    .select(
      "id, status, total_usd, shipping_usd, insurance_usd, created_at, " +
        "order_items(id, price_usd, shipping_choice, shipping_paid_usd, insurance_paid_usd, carrier, service, " +
        "tracking_code, tracking_url, tracking_status, shipped_at, delivered_at, artworks(title, slug, image_url))",
    )
    .eq("buyer_id", auth.user.id)
    // Abandoned or cancelled checkouts are not orders to the buyer.
    .in("status", ["paid", "shipped", "delivered", "completed"])
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load your orders." }, { status: 500 });
  return NextResponse.json({ orders: data ?? [] });
}
