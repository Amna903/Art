"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { siteMediaUrl } from "@/lib/images/thumb-url";

export type CountrySound = {
  country_slug: string;
  title: string | null;
  audio_url: string; // storage path within `country-sounds` bucket
};

/**
 * Fetch all uploaded country sounds. Returns a map: slug -> playable URL.
 * The `country-sounds` bucket is public; URLs go through the Vercel-cached
 * /media route (app/media) so Supabase serves each file about once.
 */
export function useCountrySoundUrls() {
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("country_sounds")
        .select("country_slug, audio_url");
      if (error || !data || data.length === 0) return;
      if (cancelled) return;
      const map: Record<string, string> = {};
      for (const row of data) {
        const { publicUrl } = supabase.storage.from("country-sounds").getPublicUrl(row.audio_url).data;
        map[row.country_slug] = siteMediaUrl(publicUrl);
      }
      setUrls(map);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return urls;
}

export async function listCountrySounds(): Promise<CountrySound[]> {
  const { data, error } = await supabase
    .from("country_sounds")
    .select("country_slug, title, audio_url")
    .order("country_slug");
  if (error) throw error;
  return (data ?? []) as CountrySound[];
}

export async function uploadCountrySound(
  slug: string,
  file: File,
  title: string | null,
): Promise<void> {
  const ext = file.name.split(".").pop() || "mp3";
  const path = `${slug}/${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from("country-sounds")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upErr) throw upErr;

  // Fetch existing row for cleanup of prior file
  const { data: prev } = await supabase
    .from("country_sounds")
    .select("audio_url")
    .eq("country_slug", slug)
    .maybeSingle();

  const { error: dbErr } = await supabase
    .from("country_sounds")
    .upsert({ country_slug: slug, audio_url: path, title }, { onConflict: "country_slug" });
  if (dbErr) throw dbErr;

  if (prev?.audio_url && prev.audio_url !== path) {
    await supabase.storage.from("country-sounds").remove([prev.audio_url]);
  }
}

export async function deleteCountrySound(slug: string, path: string): Promise<void> {
  await supabase.storage.from("country-sounds").remove([path]);
  await supabase.from("country_sounds").delete().eq("country_slug", slug);
}
