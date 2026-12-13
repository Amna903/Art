import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { runOriginalityCheck } from "@/lib/originality/check";
import { generateThumbnails } from "@/lib/images/thumbnails";

export const runtime = "nodejs";
export const maxDuration = 60;

type ArtworkInput = Database["public"]["Tables"]["artworks"]["Insert"];

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Originality checks are not configured.");
  return createClient<Database>(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anon || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Originality checks are not configured." }, { status: 501 });
  }
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Missing auth token." }, { status: 401 });

  const caller = createClient<Database>(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user } } = await caller.auth.getUser(token);
  if (!user) return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  const { data: roles } = await caller.from("user_roles").select("role").eq("user_id", user.id);
  const isAdmin = (roles ?? []).some((row) => row.role === "admin");
  const isArtist = (roles ?? []).some((row) => row.role === "artist");
  if (!isAdmin && !isArtist) return NextResponse.json({ error: "Artist or admin role required." }, { status: 403 });

  let body: { artwork?: Partial<ArtworkInput> & { id?: string } };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = body.artwork;
  if (!input?.title?.trim() || !input.image_url?.trim() || !(Number(input.price_usd) > 0)) {
    return NextResponse.json({ error: "Title, image, and a positive price are required." }, { status: 400 });
  }

  const service = serviceClient();
  if (!isAdmin) {
    const { data: profile } = await service.from("profiles").select("country").eq("id", user.id).maybeSingle();
    if (!profile?.country || profile.country !== input.country) {
      return NextResponse.json({ error: "Artwork country must match your registered profile country." }, { status: 403 });
    }
  }
  let needsThumbs = true;
  if (input.id) {
    const { data: existing } = await service
      .from("artworks")
      .select("id, artist_id, image_url, thumb_base")
      .eq("id", input.id)
      .maybeSingle();
    if (!existing) return NextResponse.json({ error: "Artwork not found." }, { status: 404 });
    if (!isAdmin && existing.artist_id !== user.id) return NextResponse.json({ error: "You can only edit your own artwork." }, { status: 403 });
    needsThumbs = existing.image_url !== input.image_url || !existing.thumb_base;
  } else if (!isAdmin && input.artist_id && input.artist_id !== user.id) {
    return NextResponse.json({ error: "You can only submit artwork for yourself." }, { status: 403 });
  }

  try {
    const originality = await runOriginalityCheck({ imageUrl: input.image_url, excludeArtworkId: input.id });
    const requestedStatus = isAdmin
      ? input.status ?? "draft"
      : input.status === "pending_review"
        ? "pending_review"
        : "draft";
    const status = originality.decision === "blocked" ? "blocked" : originality.decision === "review" ? "pending_review" : requestedStatus;
    // Never trust status or originality fields supplied by the browser.
    const submitted = { ...input };
    delete submitted.id;
    if (!isAdmin) {
      delete submitted.managed_artist_id;
      // Printed on the certificate, so set by the admin only.
      delete submitted.reference_number;
      delete submitted.signature;
    }
    const payload: ArtworkInput = {
      ...submitted,
      artist_id: isAdmin ? input.artist_id ?? user.id : user.id,
      title: input.title.trim(),
      image_url: input.image_url.trim(),
      price_usd: Number(input.price_usd),
      ...Object.fromEntries(
        (["parcel_length_cm", "parcel_width_cm", "parcel_height_cm", "parcel_weight_kg"] as const)
          .filter((k) => k in input)
          .map((k) => [k, Number(input[k]) > 0 ? Number(input[k]) : null]),
      ),
      slug: input.slug?.trim() || `${input.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${crypto.randomUUID().slice(0, 6)}`,
      status,
      image_phash: originality.phash,
      originality_status: originality.decision,
      originality_score: originality.score,
      originality_report: { decision: originality.decision, score: originality.score, matches: originality.matches, webSearch: originality.webSearch, note: originality.note },
      originality_checked_at: new Date().toISOString(),
    };
    const query = input.id
      ? service.from("artworks").update(payload).eq("id", input.id).select().single()
      : service.from("artworks").insert(payload).select().single();
    const { data, error } = await query;
    if (error) {
      const message = friendlyArtworkError(error);
      return NextResponse.json({ error: message }, { status: message === error.message ? 500 : 400 });
    }
    // List thumbnails (640/1280 WebP) for a new or changed image. A failure
    // here never fails the save: lists fall back to the original image, and
    // the admin "Generate missing thumbnails" button retries.
    if (needsThumbs) {
      try {
        await generateThumbnails([data.id]);
      } catch (thumbError) {
        console.error("[thumbnails]", thumbError);
      }
    }
    return NextResponse.json({ artwork: data, originality });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save artwork." }, { status: 500 });
  }
}

// Database errors an admin or artist can fix themselves, in plain words.
function friendlyArtworkError(error: { code?: string; message: string }): string {
  if (error.code === "23505" && error.message.includes("reference_number")) {
    return "This reference number is already used by another artwork. Enter a different one or leave it empty.";
  }
  if (error.code === "23505" && error.message.includes("slug")) {
    return "Another artwork already uses this web address (slug). Change the slug or leave it empty.";
  }
  if (error.message.includes("originality check before publication")) {
    return "This artwork can't be published until its originality check is approved. Approve it in the admin Originality tab.";
  }
  return error.message;
}
