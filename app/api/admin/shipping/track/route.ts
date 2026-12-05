import { NextResponse } from "next/server";
import { adminServiceClient } from "@/lib/shipping-admin";
import { easyPostKey, getShipment } from "@/lib/easypost";
import { applyTrackingStatus } from "@/lib/shipping-tracking";

export const runtime = "nodejs";

// POST { orderItemId } → asks EasyPost for the parcel's current status now
// (the webhook does this automatically; this catches up older shipments).
export async function POST(req: Request) {
  if (!easyPostKey()) return NextResponse.json({ error: "Shipping is not configured (EASYPOST_API_KEY)." }, { status: 501 });
  const auth = await adminServiceClient(req);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { db } = auth;

  const body = (await req.json().catch(() => ({}))) as { orderItemId?: string };
  if (!body.orderItemId) return NextResponse.json({ error: "Missing order item." }, { status: 400 });
  const { data: item } = await db.from("order_items").select("easypost_shipment_id").eq("id", body.orderItemId).maybeSingle();
  if (!item?.easypost_shipment_id) return NextResponse.json({ error: "No shipment for this artwork yet." }, { status: 409 });

  try {
    const shipment = await getShipment(item.easypost_shipment_id);
    const status = shipment.tracker?.status;
    if (!status) return NextResponse.json({ error: "No tracking information yet." }, { status: 409 });
    const result = await applyTrackingStatus(db, { shipmentId: item.easypost_shipment_id }, status, shipment.tracker?.updated_at);
    return NextResponse.json({ status, orderStatus: result?.orderStatus ?? null });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not reach EasyPost." }, { status: 502 });
  }
}
