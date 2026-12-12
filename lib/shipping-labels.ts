import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { buyShipment } from "@/lib/easypost";
import { sendPush } from "@/lib/push";
import { MAX_INSURANCE_USD } from "@/lib/shipping-insurance";

export { MAX_INSURANCE_USD, insuranceFeeUsd } from "@/lib/shipping-insurance";

/**
 * Buys the shipping label for one sold artwork and tells the buyer.
 * Used by Admin → Orders → Ship, and automatically after payment when the
 * buyer picked a shipping option at checkout (Stripe webhook).
 */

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

export type Label = {
  carrier: string | null;
  service: string | null;
  tracking_code: string | null;
  tracking_url: string | null;
  label_url: string | null;
  shipping_cost_usd: number | null;
  shipped_at: string;
};

/** Buys the label; throws with a readable message if EasyPost refuses. */
export async function buyLabelForItem(
  db: SupabaseClient<Database>,
  item: { id: string; order_id: string; price_usd: number; title: string; buyerEmail?: string | null; buyerId?: string | null },
  shipmentId: string,
  rateId: string,
  insure: boolean,
): Promise<Label> {
  const shipment = await buyShipment(shipmentId, rateId, insure ? Math.min(Number(item.price_usd), MAX_INSURANCE_USD) : undefined);
  const rate = shipment.selected_rate;
  const label: Label = {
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

  if (item.buyerEmail && label.tracking_code) {
    await emailBuyer(item.buyerEmail, item.title, label.carrier ?? "the carrier", label.tracking_code, label.tracking_url);
  }
  if (item.buyerId && label.tracking_code) {
    await sendPush({ userIds: [item.buyerId] }, {
      title: "Your artwork has shipped",
      body: "{title} is on its way. Tap to follow the delivery.",
      vars: { title: item.title },
      url: "/account",
      tag: `ship-${item.id}`,
    }, db as never);
  }
  return label;
}
