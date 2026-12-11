import { NextResponse } from "next/server";
import { adminServiceClient } from "@/lib/shipping-admin";
import { buyShipment, easyPostKey } from "@/lib/easypost";
import { sendPush } from "@/lib/push";

export const runtime = "nodejs";

// EasyPost refuses insurance above this per parcel; higher-value works need
// separate fine-art cover.
const MAX_INSURANCE_USD = 5000;

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Best-effort tracking email to the buyer; a failure never undoes the label.
async function emailBuyer(to: string, title: string, carrier: string, tracking: string, url: string | null) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || "NUA-ARTE Concierge <onboarding@resend.dev>",
        to: [to],
        subject: `Your artwork is on its way — ${title}`,
        html: `<div style="font-family:sans-serif;font-size:14px;color:#161616">
          <h2 style="font-weight:400">Your artwork has shipped</h2>
          <p><strong>${esc(title)}</strong> is on its way with ${esc(carrier)}.</p>
          <p><strong>Tracking number:</strong> ${esc(tracking)}</p>
          ${url ? `<p><a href="${esc(url)}">Track your delivery</a></p>` : ""}
          <p>Thank you for collecting with NUA-ARTE.</p>
        </div>`,
      }),
    });
  } catch (err) {
    console.error("[shipping] buyer email failed:", err);
  }
}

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
    const shipment = await buyShipment(body.shipmentId, body.rateId, body.insure ? Math.min(Number(item.price_usd), MAX_INSURANCE_USD) : undefined);
    const rate = shipment.selected_rate;
    const label = {
      carrier: rate?.carrier ?? null,
      service: rate?.service ?? null,
      tracking_code: shipment.tracking_code ?? null,
      tracking_url: shipment.tracker?.public_url ?? null,
      label_url: shipment.postage_label?.label_url ?? null,
      shipping_cost_usd: rate?.rate ? Number(rate.rate) : null,
      shipped_at: new Date().toISOString(),
    };
    await db.from("order_items").update(label).eq("id", item.id);

    // Once every artwork in the order has a label, the order is "shipped".
    const { data: siblings } = await db.from("order_items").select("tracking_code").eq("order_id", item.order_id);
    if ((siblings ?? []).every((s) => s.tracking_code)) {
      await db.from("orders").update({ status: "shipped" }).eq("id", item.order_id).eq("status", "paid");
    }

    const buyer = (item.orders as unknown as { shipping_address: { email?: string | null } | null } | null)?.shipping_address;
    const title = (item.artworks as unknown as { title: string } | null)?.title ?? "Your artwork";
    if (buyer?.email && label.tracking_code) {
      await emailBuyer(buyer.email, title, label.carrier ?? "the carrier", label.tracking_code, label.tracking_url);
    }
    const buyerId = (item.orders as unknown as { buyer_id?: string | null } | null)?.buyer_id;
    if (buyerId && label.tracking_code) {
      await sendPush({ userIds: [buyerId] }, {
        title: "Your artwork has shipped",
        body: "{title} is on its way. Tap to follow the delivery.",
        vars: { title },
        url: "/account",
        tag: `ship-${item.id}`,
      }, db);
    }
    return NextResponse.json(label);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not buy the label." }, { status: 502 });
  }
}
