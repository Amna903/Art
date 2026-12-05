import { NextResponse } from "next/server";
import { startCheckout } from "@/lib/checkout";
import { PAYMENTS_ENABLED } from "@/lib/features";

// Basket checkout — one Stripe session for everything in the basket: confirmed
// quotes and artworks at their listed price.
export async function POST(req: Request) {
  if (!PAYMENTS_ENABLED) return NextResponse.json({ error: "Online payments are not available yet." }, { status: 503 });
  const body = await req.json().catch(() => ({}));
  const result = await startCheckout(req, { quoteTokens: body.quoteTokens, artworkSlugs: body.artworkSlugs }, "/basket");
  return "url" in result ? NextResponse.json(result) : NextResponse.json({ error: result.error }, { status: result.status });
}
