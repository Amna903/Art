"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useLanguage, useRouter } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import { buttonClass } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { ListRowSkeleton } from "@/components/ui/Skeleton";
import { compressImage } from "@/lib/utils/compress-image";
import { pingRevalidate } from "@/lib/utils/revalidate";
import { F } from "./FormField";

type Tables = Database["public"]["Tables"];
type Work = Pick<Tables["artworks"]["Row"], "id" | "title" | "image_url" | "status">;
type Sale = Omit<Tables["available_works"]["Row"], "created_at">;
type Event = Pick<Tables["exhibition_events"]["Row"], "id" | "menu_label">;

const newSale = (id: string): Sale => ({
  artwork_id: id,
  is_listed: true,
  detail_image_url: null,
  event_ids: [],
  purchase_mode: "purchase",
  shipping_note: null,
});

/** Chooses which artworks are on /available-works and how each is sold. */
export function AvailableWorksAdmin() {
  const { t } = useLanguage();
  const router = useRouter();
  const [events, setEvents] = useState<Event[]>([]);
  const [sales, setSales] = useState<Map<string, Sale>>(new Map());
  const [setUp, setSetUp] = useState<Work[]>([]);
  const [results, setResults] = useState<Work[]>([]);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<{ work: Work; sale: Sale } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = async () => {
    const [ev, sa] = await Promise.all([
      supabase.from("exhibition_events").select("id, menu_label").order("event_date", { ascending: false }),
      supabase.from("available_works").select("*").order("created_at", { ascending: true }),
    ]);
    const error = ev.error ?? sa.error;
    if (error) setMessage(error.message);
    const rows = sa.data ?? [];
    const { data: works } = rows.length
      ? await supabase.from("artworks").select("id, title, image_url, status").in("id", rows.map((r) => r.artwork_id))
      : { data: [] as Work[] };
    const byId = new Map((works ?? []).map((w) => [w.id, w]));
    setEvents(ev.data ?? []);
    setSales(new Map(rows.map(({ created_at: _created, ...r }) => [r.artwork_id, r])));
    setSetUp(rows.flatMap((r) => byId.get(r.artwork_id) ?? []));
    setLoading(false);
  };

  useEffect(() => {
    (async () => {
      await load();
    })();
  }, []);

  const search = query.replace(/[,()*%\\]/g, " ").trim();
  useEffect(() => {
    if (!search) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("artworks")
        .select("id, title, image_url, status")
        .eq("status", "published")
        .ilike("title", `%${search}%`)
        .order("title")
        .limit(20);
      if (!cancelled) setResults(data ?? []);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  const edit = (work: Work) => {
    setMessage("");
    setDraft({ work, sale: sales.get(work.id) ?? newSale(work.id) });
  };
  const set = (patch: Partial<Sale>) => setDraft((d) => d && { ...d, sale: { ...d.sale, ...patch } });

  const upload = async (file: File) => {
    if (!draft) return;
    setBusy(true);
    setMessage("");
    try {
      const image = await compressImage(file, { maxWidth: 1800, maxHeight: 1800, maxBytes: 900 * 1024 });
      const path = `details/${draft.work.id}/${Date.now()}.webp`;
      const { error } = await supabase.storage.from("exhibitions").upload(path, image, { contentType: "image/webp" });
      if (error) throw error;
      set({ detail_image_url: supabase.storage.from("exhibitions").getPublicUrl(path).data.publicUrl });
    } catch (e) {
      setMessage(t(e instanceof Error ? e.message : "Upload failed."));
    }
    setBusy(false);
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    const { error } = await supabase
      .from("available_works")
      .upsert({ ...draft.sale, shipping_note: draft.sale.shipping_note?.trim() || null });
    setBusy(false);
    if (error) return setMessage(error.message);
    setDraft(null);
    setQuery("");
    setMessage(t("Saved."));
    await load();
    await pingRevalidate("artworks");
    router.refresh();
  };

  if (loading) return <ListRowSkeleton count={4} />;

  return (
    <section className="space-y-8">
      <p className="max-w-2xl text-sm text-on-surface-variant">
        {t("Choose which published artworks appear on the Available Works page. Title, price and size come from the artwork itself, and collections from the Collections tab. A sold work leaves the page by itself.")}
      </p>
      {message && <p role="status" className="border border-primary/10 px-3 py-2 text-sm">{message}</p>}

      {draft ? (
        <div className="space-y-6 border border-primary/10 p-6">
          <h3 className="font-headline-sm text-headline-sm">{draft.work.title}</h3>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={draft.sale.is_listed} onChange={(e) => set({ is_listed: e.target.checked })} />
            {t("Show in Available Works")}
          </label>
          <fieldset>
            <legend className="mb-2 font-label-caps text-label-caps uppercase text-on-surface-variant">{t("Exhibitions")}</legend>
            <div className="flex flex-wrap gap-6">
              {events.map((ev) => (
                <label key={ev.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.sale.event_ids.includes(ev.id)}
                    onChange={(e) =>
                      set({ event_ids: e.target.checked ? [...draft.sale.event_ids, ev.id] : draft.sale.event_ids.filter((id) => id !== ev.id) })
                    }
                  />
                  {t(ev.menu_label)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-5 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block font-label-caps text-label-caps uppercase text-on-surface-variant">{t("Button")}</span>
              <Select value={draft.sale.purchase_mode} onChange={(e) => set({ purchase_mode: e.target.value as Sale["purchase_mode"] })}>
                <option value="purchase">{t("Purchase this work")}</option>
                <option value="request">{t("Request to purchase")}</option>
              </Select>
            </label>
            <F label={t("How it ships (optional)")} value={draft.sale.shipping_note ?? ""} onChange={(v) => set({ shipping_note: v })} />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {draft.sale.detail_image_url && (
              <div className="relative h-24 w-24 bg-surface-container">
                <Image src={draft.sale.detail_image_url} alt="" fill sizes="96px" className="object-cover" />
              </div>
            )}
            <label className={buttonClass({ variant: "secondary", size: "sm", className: busy ? "pointer-events-none opacity-60" : "cursor-pointer" })}>
              {busy ? t("Please wait…") : draft.sale.detail_image_url ? t("Replace detail photo") : t("Add detail photo")}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(file);
                  e.currentTarget.value = "";
                }}
              />
            </label>
            {draft.sale.detail_image_url && (
              <button type="button" onClick={() => set({ detail_image_url: null })} className="text-sm text-secondary hover:underline">
                {t("Remove")}
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <button type="button" disabled={busy} onClick={save} className={buttonClass({ size: "sm" })}>{t("Save")}</button>
            <button type="button" onClick={() => setDraft(null)} className={buttonClass({ variant: "secondary", size: "sm" })}>{t("Cancel")}</button>
          </div>
        </div>
      ) : (
        <>
          <div>
            <label className="block max-w-xl">
              <span className="mb-2 block font-label-caps text-label-caps uppercase text-on-surface-variant">{t("Add an artwork: search by title")}</span>
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            {search && (results.length ? <WorkList works={results} sales={sales} events={events} onEdit={edit} /> : <p className="mt-4 text-sm text-on-surface-variant">{t("No results.")}</p>)}
          </div>
          <div>
            <h3 className="font-headline-sm text-headline-sm">{t("Works on the page")}</h3>
            {setUp.length ? (
              <WorkList works={setUp} sales={sales} events={events} onEdit={edit} />
            ) : (
              <p className="mt-4 text-sm text-on-surface-variant">{t("None yet. The page stays out of the menu until you add one.")}</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function WorkList({ works, sales, events, onEdit }: { works: Work[]; sales: Map<string, Sale>; events: Event[]; onEdit: (w: Work) => void }) {
  const { t } = useLanguage();
  return (
    <ul className="mt-4 divide-y divide-primary/10 border-y border-primary/10">
      {works.map((w) => {
        const sale = sales.get(w.id);
        const info = sale
          ? [
              !sale.is_listed ? t("Hidden") : w.status !== "published" ? t("Not shown: {status}", { status: t(w.status) }) : t("Showing"),
              t(sale.purchase_mode === "purchase" ? "Purchase this work" : "Request to purchase"),
              ...events.filter((e) => sale.event_ids.includes(e.id)).map((e) => t(e.menu_label)),
            ].join(" · ")
          : "";
        return (
          <li key={w.id} className="flex items-center gap-4 py-3">
            <div className="relative h-14 w-14 shrink-0 bg-surface-container">
              {w.image_url && <Image src={w.image_url} alt="" fill sizes="56px" className="object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate">{w.title}</p>
              {info && <p className="text-xs text-on-surface-variant">{info}</p>}
            </div>
            <button type="button" onClick={() => onEdit(w)} className={buttonClass({ variant: "secondary", size: "sm" })}>
              {sale ? t("Edit") : t("Add")}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
