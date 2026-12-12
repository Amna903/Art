import { NextResponse } from "next/server";
import { adminServiceClient } from "@/lib/shipping-admin";
import { easyPostKey } from "@/lib/easypost";
import { buyLabelForItem } from "@/lib/shipping-labels";

export const runtime = "nodejs";

// POST { orderItemId, shipmentId, rateId, insure } → buys the label.
export async function POST(req: Request) {
  if (!easyPostKey()) return NextResponse.json({ error: "Shipping is not configured (EASYPOST_API_KEY)." }, { status: 501 });
  const auth = await adminServiceClient(req);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { db } = auth;

  const body = (await req.json().catch(() => ({}))) as { orderItemId?: string; shipmentId?: string; rateId?: string; insure?: boolean };
  if (!body.orderItemId || !body.shipmentId || !body.rateId) return NextResponse.json({ error: "Missing details." }, { status: 400 });

  const { data: item } = await db
    .from("order_items")
    .select("id, order_id, price_usd, easypost_shipment_id, tracking_code, artworks(title), orders(shipping_address, buyer_id)")
    .eq("id", body.orderItemId)
    .maybeSingle();
  if (!item) return NextResponse.json({ error: "Order item not found." }, { status: 404 });
  if (item.tracking_code) return NextResponse.json({ error: "A label was already bought for this artwork." }, { status: 409 });
  // Only the shipment we created for this item can be bought for it.
  if (item.easypost_shipment_id !== body.shipmentId) return NextResponse.json({ error: "These rates are out of date. Get rates again." }, { status: 409 });

  try {
    const order = item.orders as unknown as { shipping_address: { email?: string | null } | null; buyer_id?: string | null } | null;
    const label = await buyLabelForItem(db, {
      id: item.id,
      order_id: item.order_id,
      price_usd: Number(item.price_usd),
      title: (item.artworks as unknown as { title: string } | null)?.title ?? "Your artwork",
      buyerEmail: order?.shipping_address?.email,
      buyerId: order?.buyer_id,
    }, body.shipmentId, body.rateId, !!body.insure);
    return NextResponse.json(label);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not buy the label." }, { status: 502 });
  }
}
