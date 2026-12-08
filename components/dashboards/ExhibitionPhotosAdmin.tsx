"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useLanguage, useRouter } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import { buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { ListRowSkeleton } from "@/components/ui/Skeleton";
import { compressImage } from "@/lib/utils/compress-image";
import { pingRevalidate } from "@/lib/utils/revalidate";
import { slugify } from "@/lib/utils/slugify";
import { F } from "./FormField";

type Tables = Database["public"]["Tables"];
type Event = Tables["exhibition_events"]["Row"];
type Photo = Tables["exhibition_photos"]["Row"];

const EMPTY = { id: "", title: "", city: "", event_date: "", menu_label: "", jump_label: "" };

/** Events and their photos for /exhibition-photos. */
export function ExhibitionPhotosAdmin() {
  const { t } = useLanguage();
  const router = useRouter();
  const [events, setEvents] = useState<Event[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selected, setSelected] = useState("");
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  const [credit, setCredit] = useState("");
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [ev, ph] = await Promise.all([
      supabase.from("exhibition_events").select("*").order("event_date", { ascending: false }),
      supabase.from("exhibition_photos").select("*").order("position").order("created_at"),
    ]);
    const error = ev.error ?? ph.error;
    if (error) setMessage(error.message);
    setEvents(ev.data ?? []);
    setPhotos(ph.data ?? []);
    setSelected((s) => s || (ev.data?.[0]?.id ?? ""));
    setLoading(false);
  };
  useEffect(() => {
    (async () => {
      await load();
    })();
  }, []);

  /** Runs one or more writes, then refreshes this list and the public page. */
  const write = async (run: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    setMessage("");
    const { error } = await run();
    if (error) setMessage(error.message);
    await load();
    await pingRevalidate("exhibitions");
    router.refresh();
    setBusy(false);
    return !error;
  };

  const event = events.find((e) => e.id === selected);
  const eventPhotos = photos.filter((p) => p.event_id === selected);

  const saveEvent = async () => {
    if (!form) return;
    const { id, ...f } = form;
    if (!f.title.trim() || !f.city.trim() || !f.event_date) return setMessage(t("Title, city and date are required."));
    const row = {
      title: f.title.trim(),
      city: f.city.trim(),
      event_date: f.event_date,
      menu_label: f.menu_label.trim() || f.title.trim(),
      jump_label: f.jump_label.trim() || f.city.trim(),
    };
    // The slug is in shared links, so it never changes after creation.
    const ok = await write(() =>
      id
        ? supabase.from("exhibition_events").update(row).eq("id", id)
        : supabase.from("exhibition_events").insert({ ...row, slug: `${slugify(row.city)}-${row.event_date}` }),
    );
    if (ok) setForm(null);
  };

  const upload = async (files: File[]) => {
    if (!event || !files.length) return;
    setBusy(true);
    setMessage("");
    const failed: string[] = [];
    let position = Math.max(-1, ...eventPhotos.map((p) => p.position));
    for (const [i, file] of files.entries()) {
      setProgress(t("Uploading {n} of {total}…", { n: i + 1, total: files.length }));
      try {
        const [full, thumb] = [
          await compressImage(file, { maxWidth: 2200, maxHeight: 2200, maxBytes: 1200 * 1024 }),
          await compressImage(file, { maxWidth: 900, maxHeight: 900, maxBytes: 300 * 1024 }),
        ];
        const base = `photos/${event.id}/${crypto.randomUUID()}`;
        const urls: string[] = [];
        for (const [suffix, f] of [["", full], ["-thumb", thumb]] as const) {
          const path = `${base}${suffix}.webp`;
          const { error } = await supabase.storage.from("exhibitions").upload(path, f, { contentType: "image/webp" });
          if (error) throw error;
          urls.push(supabase.storage.from("exhibitions").getPublicUrl(path).data.publicUrl);
        }
        position += 1;
        const { error } = await supabase
          .from("exhibition_photos")
          .insert({ event_id: event.id, image_url: urls[0], thumb_url: urls[1], credit: credit.trim(), position });
        if (error) throw new Error(error.message);
      } catch (e) {
        failed.push(`${file.name}: ${t(e instanceof Error ? e.message : "Upload failed.")}`);
      }
    }
    setProgress("");
    await load();
    await pingRevalidate("exhibitions");
    router.refresh();
    if (failed.length) setMessage(failed.join(" / "));
    setBusy(false);
  };

  const makeLead = (p: Photo) =>
    write(async () => {
      const cleared = await supabase.from("exhibition_photos").update({ is_lead: false }).eq("event_id", p.event_id);
      return cleared.error ? cleared : supabase.from("exhibition_photos").update({ is_lead: true }).eq("id", p.id);
    });

  const move = (i: number, step: number) =>
    write(async () => {
      const [a, b] = [eventPhotos[i], eventPhotos[i + step]];
      const first = await supabase.from("exhibition_photos").update({ position: b.position }).eq("id", a.id);
      return first.error ? first : supabase.from("exhibition_photos").update({ position: a.position }).eq("id", b.id);
    });

  const removePhoto = (p: Photo) => {
    if (!confirm(t("Delete this photo?"))) return;
    void write(async () => {
      const res = await supabase.from("exhibition_photos").delete().eq("id", p.id);
      const paths = [p.image_url, p.thumb_url].map((u) => u.split("/public/exhibitions/")[1]).filter(Boolean);
      if (!res.error && paths.length) await supabase.storage.from("exhibitions").remove(paths);
      return res;
    });
  };

  if (loading) return <ListRowSkeleton count={4} />;
  const canUpload = !busy && !!credit.trim();
  const link = "text-xs hover:text-secondary disabled:opacity-30";

  return (
    <section className="space-y-8">
      {message && <p role="alert" className="border border-secondary/40 px-3 py-2 text-sm">{message}</p>}

      <div className="flex flex-wrap gap-2">
        {events.map((e) => (
          <button key={e.id} type="button" disabled={busy} onClick={() => setSelected(e.id)} className={buttonClass({ size: "sm", variant: e.id === selected ? "primary" : "secondary" })}>
            {e.jump_label}
          </button>
        ))}
        <button type="button" onClick={() => setForm(EMPTY)} className={buttonClass({ size: "sm", variant: "secondary" })}>
          {t("+ New event")}
        </button>
      </div>

      {form && (
        <div className="space-y-5 border border-primary/10 p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <F label={t("Title")} value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
            <F label={t("City")} value={form.city} onChange={(v) => setForm({ ...form, city: v })} />
            <F label={t("Date")} type="date" value={form.event_date} onChange={(v) => setForm({ ...form, event_date: v })} />
            <F label={t("Name in the Available Works menu")} value={form.menu_label} onChange={(v) => setForm({ ...form, menu_label: v })} />
            <F label={t("“Jump to” name (e.g. Miami / aAO)")} value={form.jump_label} onChange={(v) => setForm({ ...form, jump_label: v })} />
          </div>
          <div className="flex gap-3">
            <button type="button" disabled={busy} onClick={saveEvent} className={buttonClass({ size: "sm" })}>{t("Save")}</button>
            <button type="button" onClick={() => setForm(null)} className={buttonClass({ size: "sm", variant: "secondary" })}>{t("Cancel")}</button>
          </div>
        </div>
      )}

      {event && (
        <>
          <div className="flex flex-wrap items-baseline gap-4">
            <h3 className="font-headline-sm text-headline-sm">{event.title}</h3>
            <span className="text-sm text-on-surface-variant">{event.city} / {event.event_date}</span>
            <button type="button" onClick={() => setForm(event)} className={link}>{t("Edit")}</button>
            <button
              type="button"
              disabled={busy}
              className={link}
              onClick={async () => {
                if (!confirm(t("Delete this event and all its photos?"))) return;
                if (await write(() => supabase.from("exhibition_events").delete().eq("id", event.id)))
                  setSelected(events.find((e) => e.id !== event.id)?.id ?? "");
              }}
            >
              {t("Delete")}
            </button>
          </div>

          <div className="flex flex-wrap items-end gap-4 border border-primary/10 p-6">
            <div className="min-w-64 flex-1">
              <F label={t("Photographer’s name (required)")} value={credit} onChange={setCredit} />
            </div>
            <label className={buttonClass({ size: "sm", className: canUpload ? "cursor-pointer" : "pointer-events-none opacity-50" })}>
              {progress || t("Add photos")}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={!canUpload}
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.currentTarget.value = "";
                  void upload(files);
                }}
              />
            </label>
          </div>

          <ul className="grid grid-cols-2 gap-5 md:grid-cols-4">
            {eventPhotos.map((p, i) => (
              <li key={p.id} className="space-y-2">
                <div className="relative aspect-square bg-surface-container">
                  <Image src={p.thumb_url} alt="" fill sizes="25vw" className="object-cover" />
                  {p.is_lead && <span className="absolute left-2 top-2 bg-secondary px-2 py-1 text-xs text-on-primary">{t("Lead photo")}</span>}
                </div>
                <Input
                  key={p.credit}
                  aria-label={t("Photographer’s name (required)")}
                  defaultValue={p.credit}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (!v) e.target.value = p.credit;
                    else if (v !== p.credit) void write(() => supabase.from("exhibition_photos").update({ credit: v }).eq("id", p.id));
                  }}
                />
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} className={link}>{t("Earlier")}</button>
                  <button type="button" disabled={busy || i === eventPhotos.length - 1} onClick={() => move(i, 1)} className={link}>{t("Later")}</button>
                  {!p.is_lead && <button type="button" disabled={busy} onClick={() => makeLead(p)} className={link}>{t("Make lead")}</button>}
                  <button type="button" disabled={busy} onClick={() => removePhoto(p)} className={link}>{t("Delete")}</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
