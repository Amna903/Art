import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { serviceDb } from "@/lib/push";
import { isLocale } from "@/lib/i18n/config";

export const runtime = "nodejs";

type Body = { subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; lang?: string; endpoint?: string };

/** The signed-in user, if the request carries a valid Supabase token. */
async function callerId(req: Request): Promise<string | null> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !anon) return null;
  const { data } = await createClient(url, anon).auth.getUser(token);
  return data.user?.id ?? null;
}

const validEndpoint = (e: unknown): e is string => typeof e === "string" && e.startsWith("https://") && e.length < 1000;

/** Saves (or refreshes) this browser's push subscription. */
export async function POST(req: Request) {
  const db = serviceDb();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 501 });
  const body = (await req.json().catch(() => ({}))) as Body;
  const sub = body.subscription;
  if (!validEndpoint(sub?.endpoint) || !sub?.keys?.p256dh || !sub.keys.auth) {
    return NextResponse.json({ error: "Invalid subscription." }, { status: 400 });
  }
  const userId = await callerId(req);
  const row: Record<string, unknown> = {
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
    lang: isLocale(body.lang) ? body.lang : "en",
    updated_at: new Date().toISOString(),
  };
  // Only ever link a signed-in user; signing out doesn't unlink the device.
  if (userId) row.user_id = userId;
  const { error } = await db.from("push_subscriptions").upsert(row, { onConflict: "endpoint" });
  if (error) return NextResponse.json({ error: "Could not save." }, { status: 500 });
  return NextResponse.json({ ok: true });
}

/** Forgets this browser (the visitor turned notifications off). */
export async function DELETE(req: Request) {
  const db = serviceDb();
  if (!db) return NextResponse.json({ error: "Not configured." }, { status: 501 });
  const { endpoint } = (await req.json().catch(() => ({}))) as Body;
  if (!validEndpoint(endpoint)) return NextResponse.json({ error: "Invalid endpoint." }, { status: 400 });
  await db.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return NextResponse.json({ ok: true });
}
