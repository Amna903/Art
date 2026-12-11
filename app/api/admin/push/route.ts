import { NextResponse } from "next/server";
import { adminServiceClient } from "@/lib/shipping-admin";
import { pushConfigured, sendPush } from "@/lib/push";

export const runtime = "nodejs";

/** How many devices have notifications on. */
export async function GET(req: Request) {
  const auth = await adminServiceClient(req);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { count } = await auth.db.from("push_subscriptions" as never).select("id", { count: "exact", head: true });
  return NextResponse.json({ configured: pushConfigured(), subscribers: count ?? 0 });
}

/** Sends an admin-written message to every device with notifications on. */
export async function POST(req: Request) {
  const auth = await adminServiceClient(req);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  if (!pushConfigured()) return NextResponse.json({ error: "Notifications are not set up (VAPID keys missing)." }, { status: 501 });
  const body = (await req.json().catch(() => ({}))) as { title?: string; body?: string; url?: string };
  const title = body.title?.trim().slice(0, 80);
  const text = body.body?.trim().slice(0, 240);
  if (!title || !text) return NextResponse.json({ error: "Add a title and a message." }, { status: 400 });
  const url = body.url?.trim() || "/";
  if (!url.startsWith("/") || url.startsWith("//")) return NextResponse.json({ error: "The link must be a page on this site, starting with /." }, { status: 400 });
  // Admin text is sent as written, in every language.
  const result = await sendPush({ all: true }, { title, body: text, url, tag: `broadcast-${Date.now()}` });
  return NextResponse.json(result);
}
