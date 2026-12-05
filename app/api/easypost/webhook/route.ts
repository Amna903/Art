import { createHmac, timingSafeEqual } from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { applyTrackingStatus } from "@/lib/shipping-tracking";

export const runtime = "nodejs";

// EasyPost signs each event: X-Hmac-Signature: hmac-sha256-hex=<hex of
// HMAC-SHA256(body, NFKD(webhook secret))>.
function validSignature(raw: string, header: string, secret: string) {
  const expected = "hmac-sha256-hex=" + createHmac("sha256", secret.normalize("NFKD")).update(raw, "utf8").digest("hex");
  return header.length === expected.length && timingSafeEqual(Buffer.from(header), Buffer.from(expected));
}

// Subscribed (EasyPost → Webhooks) to tracker updates: in transit, out for
// delivery, delivered... Keeps order items and order status in step.
export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.EASYPOST_WEBHOOK_SECRET;
  const signature = req.headers.get("x-hmac-signature") || "";
  if (!secret || !validSignature(raw, signature, secret)) return new Response("Invalid signature", { status: 400 });

  const event = JSON.parse(raw) as {
    description?: string;
    result?: { object?: string; status?: string; tracking_code?: string; shipment_id?: string; updated_at?: string };
  };
  const tracker = event.result;
  if (!event.description?.startsWith("tracker.") || tracker?.object !== "Tracker" || !tracker.status) return new Response("ok");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return new Response("Not configured", { status: 500 });
  const db = createClient<Database>(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

  await applyTrackingStatus(db, { shipmentId: tracker.shipment_id, trackingCode: tracker.tracking_code }, tracker.status, tracker.updated_at);
  return new Response("ok");
}
