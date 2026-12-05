import { NextResponse } from "next/server";
import { startCheckout } from "@/lib/checkout";
import { PAYMENTS_ENABLED } from "@/lib/features";

// "Buy now" at the listed price (only while the admin shows prices publicly;
// the price is read from the database, not the browser).
export async function POST(req: Request) {
  if (!PAYMENTS_ENABLED) return NextResponse.json({ error: "Online payments are not available yet." }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.slug !== "string" || !body.slug) return NextResponse.json({ error: "Missing artwork." }, { status: 400 });
  const result = await startCheckout(req, { artworkSlugs: [body.slug] }, `/artworks/${body.slug}`);
  return "url" in result ? NextResponse.json(result) : NextResponse.json({ error: result.error }, { status: result.status });
}
