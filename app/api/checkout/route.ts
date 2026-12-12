import { NextResponse } from "next/server";
import { checkoutRates, checkoutSummary, startCheckout } from "@/lib/checkout";
import { PAYMENTS_ENABLED } from "@/lib/features";

export const runtime = "nodejs";

// The /checkout page. POST { step, quoteTokens?, artworkSlugs?, ... }:
//   step "summary" → artworks and prices
//   step "rates"   → { address } → shipping options per artwork
//   step "pay"     → { selections, insure, cancelPath } → Stripe URL
export async function POST(req: Request) {
  if (!PAYMENTS_ENABLED) return NextResponse.json({ error: "Online payments are not available yet." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const request = { quoteTokens: body.quoteTokens, artworkSlugs: body.artworkSlugs };
  let result: object & { error?: string; status?: number };
  if (body.step === "summary") result = await checkoutSummary(req, request);
  else if (body.step === "rates") result = await checkoutRates(req, request, body.address as never);
  else if (body.step === "pay") {
    const cancel = typeof body.cancelPath === "string" && body.cancelPath.startsWith("/") && !body.cancelPath.startsWith("//") ? body.cancelPath : "/basket";
    result = await startCheckout(req, request, { selections: body.selections, insure: body.insure }, cancel);
  } else return NextResponse.json({ error: "Unknown step." }, { status: 400 });
  if ("error" in result && result.error) return NextResponse.json({ error: result.error }, { status: result.status ?? 400 });
  return NextResponse.json(result);
}
