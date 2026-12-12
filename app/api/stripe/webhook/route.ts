import { createHmac, timingSafeEqual } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { PAYMENTS_ENABLED } from "@/lib/features";
import { sendPush } from "@/lib/push";
import { after } from "next/server";
import { buyLabelForItem } from "@/lib/shipping-labels";

function validSignature(raw: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(",").map((part) => part.split("=", 2)));
  if (!parts.t || !parts.v1) return false;
  const expected = createHmac("sha256", secret).update(`${parts.t}.${raw}`).digest("hex");
  return expected.length === parts.v1.length && timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
}

type Buyer = { name: string | null; email: string | null; phone: string | null; address: Record<string, string | null> | null };

// Best-effort "you got paid" email — a failure here must not fail the webhook,
// or Stripe would retry and re-run the order updates.
async function notifyAdmin(orderId: string, session: { amount_total?: number; currency?: string }, buyer: Buyer, items: { price_usd: number; artworks: { title: string } | null }[]) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const total = `${((session.amount_total || 0) / 100).toFixed(2)} ${(session.currency || "").toUpperCase()}`;
  const address = buyer.address ? Object.values(buyer.address).filter(Boolean).join(", ") : "—";
  const rows = items.map((i) => `<li>${esc(i.artworks?.title || "Artwork")} — ${esc(Number(i.price_usd).toFixed(2))}</li>`).join("");
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || "NUA-ARTE Concierge <onboarding@resend.dev>",
        to: [process.env.ADMIN_NOTIFICATION_EMAIL || "nuarte51@gmail.com"],
        subject: `New payment received — ${total}`,
        html: `<div style="font-family:sans-serif;font-size:14px;color:#161616">
          <h2 style="font-weight:400">Payment received</h2>
          <p><strong>Order:</strong> ${esc(orderId.slice(0, 8))} · <strong>Total:</strong> ${esc(total)}</p>
          <ul>${rows}</ul>
          <p><strong>Buyer:</strong> ${esc(buyer.name || "—")}<br>${esc(buyer.email || "")} ${esc(buyer.phone || "")}</p>
          <p><strong>Ship to:</strong> ${esc(address)}</p>
          <p>The artwork${items.length > 1 ? "s are" : " is"} now marked as sold. See Admin → Orders for details.</p>
        </div>`,
      }),
    });
  } catch (err) {
    console.error("[stripe/webhook] admin notification failed:", err);
  }
}

/**
 * Buys the shipping label for every artwork whose buyer picked a shipping
 * option at checkout. If EasyPost refuses (rate expired, address problem),
 * the error is saved on the item and admins are alerted to ship it by hand
 * from Admin → Orders.
 */
async function buyChosenLabels(db: SupabaseClient, orderId: string, buyer: Buyer) {
  const { data: order } = await db.from("orders").select("buyer_id").eq("id", orderId).maybeSingle();
  const { data: items } = await db.from("order_items")
    .select("id, order_id, price_usd, easypost_shipment_id, shipping_rate_id, insurance_paid_usd, tracking_code, artworks(title)")
    .eq("order_id", orderId);
  for (const item of (items ?? []) as unknown as {
    id: string; order_id: string; price_usd: number; easypost_shipment_id: string | null; shipping_rate_id: string | null;
    insurance_paid_usd: number | null; tracking_code: string | null; artworks: { title: string } | null;
  }[]) {
    if (item.tracking_code || !item.easypost_shipment_id || !item.shipping_rate_id) continue;
    const title = item.artworks?.title ?? "Artwork";
    try {
      await buyLabelForItem(db as never, {
        id: item.id, order_id: item.order_id, price_usd: Number(item.price_usd), title,
        buyerEmail: buyer.email, buyerId: (order as { buyer_id?: string } | null)?.buyer_id,
      }, item.easypost_shipment_id, item.shipping_rate_id, Number(item.insurance_paid_usd) > 0);
      await db.from("order_items").update({ label_error: null } as never).eq("id", item.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not buy the label.";
      console.error("[stripe/webhook] label purchase failed:", message);
      await db.from("order_items").update({ label_error: message.slice(0, 500) } as never).eq("id", item.id);
      await sendPush({ admins: true }, {
        title: "Shipping label needs attention",
        body: "The label for {title} couldn't be bought automatically. Ship it from Admin → Orders.",
        vars: { title },
        url: "/admin",
      }, db as never);
    }
  }
}

// Subscribe this endpoint to checkout.session.completed and checkout.session.expired.
export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature") || "";
  if (!secret || !validSignature(raw, signature, secret)) return new Response("Invalid signature", { status: 400 });
  const event = JSON.parse(raw);
  const session = event.data?.object;
  const orderId = session?.metadata?.order_id;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!orderId || !url || !serviceKey) return new Response("ok");
  const db = createClient(url, serviceKey);

  if (event.type === "checkout.session.completed" && session.payment_status === "paid") {
    const shipping = session.collected_information?.shipping_details || session.shipping_details || null;
    const customer = session.customer_details || {};
    // Buyer contact + delivery details, shown to admins in the Orders tab.
    // The delivery address now comes from our checkout page (saved on the
    // order before payment); Stripe only fills gaps, e.g. the email.
    const { data: existing } = await db.from("orders").select("shipping_address").eq("id", orderId).maybeSingle();
    const saved = (existing?.shipping_address ?? null) as Buyer | null;
    const buyer = {
      name: saved?.name || shipping?.name || customer.name || null,
      email: saved?.email || customer.email || null,
      phone: saved?.phone || customer.phone || null,
      address: saved?.address || shipping?.address || customer.address || null,
    };
    const { error } = await db.from("orders")
      .update({ status: "paid", stripe_checkout_session_id: session.id, shipping_address: buyer })
      .eq("id", orderId);
    if (error) return new Response("Order update failed", { status: 500 });
    const { data: items } = await db.from("order_items").select("artwork_id, price_usd, artworks(title)").eq("order_id", orderId);
    const artworkIds = (items || []).map((i) => i.artwork_id);
    if (artworkIds.length) await db.from("artworks").update({ status: "sold" }).in("id", artworkIds);
    // Closing the enquiry retires its quote link so it can't be paid twice.
    await db.from("enquiries").update({ status: "closed" }).eq("checkout_order_id", orderId);
    if (PAYMENTS_ENABLED) await notifyAdmin(orderId, session, buyer, (items || []) as unknown as { price_usd: number; artworks: { title: string } | null }[]);
    // Phone notifications (best-effort, never fail the webhook).
    const { data: order } = await db.from("orders").select("buyer_id").eq("id", orderId).maybeSingle();
    const firstTitle = ((items || [])[0] as unknown as { artworks: { title: string } | null } | undefined)?.artworks?.title || "your artwork";
    await Promise.all([
      order?.buyer_id
        ? sendPush({ userIds: [order.buyer_id] }, {
            title: "Payment confirmed",
            body: "Thank you! Your order for {title} is confirmed. We'll let you know when it ships.",
            vars: { title: firstTitle },
            url: "/account",
            tag: `order-${orderId}`,
          }, db)
        : null,
      sendPush({ admins: true }, {
        title: "New payment received",
        body: "{title} has been paid for. See Admin → Orders.",
        vars: { title: firstTitle },
        url: "/admin",
      }, db),
    ]);
    // Buy each label at the rate the buyer chose, after Stripe has its answer.
    after(() => buyChosenLabels(db, orderId, buyer));
  } else if (event.type === "checkout.session.expired") {
    await db.from("orders").update({ status: "cancelled", enquiry_id: null }).eq("id", orderId).eq("status", "pending");
  }
  return new Response("ok");
}
