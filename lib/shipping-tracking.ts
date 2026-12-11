import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { sendPush } from "@/lib/push";

/**
 * Saves a parcel's EasyPost tracking status on its order item and moves the
 * order along: 'delivered' once every artwork in it is delivered.
 * Matches the item by EasyPost shipment id, or else by tracking number.
 */
export async function applyTrackingStatus(
  db: SupabaseClient<Database>,
  match: { shipmentId?: string | null; trackingCode?: string | null },
  status: string,
  at?: string | null,
): Promise<{ orderId: string; orderStatus: string | null } | null> {
  let query = db.from("order_items").select("id, order_id, delivered_at, artworks(title), orders(shipping_address, buyer_id)");
  if (match.shipmentId) query = query.eq("easypost_shipment_id", match.shipmentId);
  else if (match.trackingCode) query = query.eq("tracking_code", match.trackingCode);
  else return null;
  const { data: item } = await query.maybeSingle();
  if (!item) return null;

  const delivered = status === "delivered";
  await db
    .from("order_items")
    .update({
      tracking_status: status,
      delivered_at: delivered ? item.delivered_at ?? at ?? new Date().toISOString() : null,
    })
    .eq("id", item.id);

  // First time this artwork is reported delivered: tell the buyer.
  if (delivered && !item.delivered_at) {
    const buyer = (item.orders as unknown as { shipping_address: { email?: string | null; name?: string | null } | null } | null)?.shipping_address;
    const title = (item.artworks as unknown as { title: string } | null)?.title ?? "Your artwork";
    if (buyer?.email) await emailDelivered(buyer.email, buyer.name ?? null, title);
    const buyerId = (item.orders as unknown as { buyer_id?: string | null } | null)?.buyer_id;
    if (buyerId) {
      await sendPush({ userIds: [buyerId] }, {
        title: "Your artwork has arrived",
        body: "{title} has been delivered. Thank you for collecting with NUA-ARTE.",
        vars: { title },
        url: "/account",
        tag: `ship-${item.id}`,
      }, db as never);
    }
  }

  const { data: siblings } = await db.from("order_items").select("tracking_status").eq("order_id", item.order_id);
  const allDelivered = (siblings ?? []).length > 0 && (siblings ?? []).every((s) => s.tracking_status === "delivered");
  if (allDelivered) {
    await db.from("orders").update({ status: "delivered" }).eq("id", item.order_id).in("status", ["paid", "shipped"]);
  }
  const { data: order } = await db.from("orders").select("status").eq("id", item.order_id).maybeSingle();
  return { orderId: item.order_id, orderStatus: order?.status ?? null };
}

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Best-effort "delivered" email; a failure never blocks the status update.
async function emailDelivered(to: string, name: string | null, title: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || "NUA-ARTE Concierge <onboarding@resend.dev>",
        to: [to],
        subject: `Delivered — ${title}`,
        html: `<div style="font-family:sans-serif;font-size:14px;color:#161616">
          <h2 style="font-weight:400">Your artwork has arrived</h2>
          <p>${name ? `Dear ${esc(name)}, ` : ""}<strong>${esc(title)}</strong> has been delivered.</p>
          <p>We hope it brings you joy for years to come. If anything is not as expected, simply reply to this email and our team will help.</p>
          <p>Thank you for collecting with NUA-ARTE.</p>
        </div>`,
      }),
    });
  } catch (err) {
    console.error("[shipping] delivered email failed:", err);
  }
}
