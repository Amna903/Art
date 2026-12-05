import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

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
  let query = db.from("order_items").select("id, order_id, delivered_at");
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

  const { data: siblings } = await db.from("order_items").select("tracking_status").eq("order_id", item.order_id);
  const allDelivered = (siblings ?? []).length > 0 && (siblings ?? []).every((s) => s.tracking_status === "delivered");
  if (allDelivered) {
    await db.from("orders").update({ status: "delivered" }).eq("id", item.order_id).in("status", ["paid", "shipped"]);
  }
  const { data: order } = await db.from("orders").select("status").eq("id", item.order_id).maybeSingle();
  return { orderId: item.order_id, orderStatus: order?.status ?? null };
}
