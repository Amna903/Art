"use client";

import { useEffect, useState } from "react";
import { useLanguage, useRouter } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import { buttonClass } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { pingRevalidate } from "@/lib/utils/revalidate";
import { ListRowSkeleton } from "@/components/ui/Skeleton";
import { F } from "./FormField";

type Row = Database["public"]["Tables"]["press_items"]["Row"];

const KINDS = [
  ["article", "Article"],
  ["interview", "Interview"],
  ["video", "Video (YouTube)"],
  ["exhibition", "Exhibition coverage"],
  ["listing", "Exhibition listing"],
] as const;

const EMPTY = { title: "", outlet: "", kind: "article", url: "", published_on: "", summary: "", image_url: "", is_featured: false };
type Form = typeof EMPTY;

/** Admin editor for /press coverage: add, edit, feature and remove items. */
export function PressAdmin() {
  const { t } = useLanguage();
  const router = useRouter();
  const [items, setItems] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<Form>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data, error } = await supabase
      .from("press_items")
      .select("*")
      .order("published_on", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error) alert(error.message);
    setItems(data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    (async () => {
      await load();
    })();
  }, []);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const afterWrite = async () => {
    await load();
    await pingRevalidate("press");
    router.refresh();
  };

  const save = async () => {
    if (!form.title.trim() || !form.outlet.trim() || !form.url.trim()) {
      alert(t("Title, publication and link are required."));
      return;
    }
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      outlet: form.outlet.trim(),
      kind: form.kind,
      url: form.url.trim(),
      published_on: form.published_on || null,
      summary: form.summary.trim() || null,
      image_url: form.image_url.trim() || null,
      is_featured: form.is_featured,
    };
    // Only one featured item at a time.
    if (payload.is_featured) {
      await supabase.from("press_items").update({ is_featured: false }).eq("is_featured", true);
    }
    const { error } = editingId
      ? await supabase.from("press_items").update(payload).eq("id", editingId)
      : await supabase.from("press_items").insert(payload);
    setSaving(false);
    if (error) {
      alert(error.message);
      return;
    }
    setForm(EMPTY);
    setEditingId(null);
    await afterWrite();
  };

  const edit = (r: Row) => {
    setEditingId(r.id);
    setForm({
      title: r.title,
      outlet: r.outlet,
      kind: r.kind,
      url: r.url,
      published_on: r.published_on ?? "",
      summary: r.summary ?? "",
      image_url: r.image_url ?? "",
      is_featured: r.is_featured,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (r: Row) => {
    if (!confirm(t("Delete “{title}”?", { title: r.title }))) return;
    const { error } = await supabase.from("press_items").delete().eq("id", r.id);
    if (error) return alert(error.message);
    await afterWrite();
  };

  return (
    <div className="space-y-10">
      <section className="border border-primary/10 p-6 space-y-5">
        <h3 className="font-headline-sm text-headline-sm">{editingId ? t("Edit press item") : t("Add press item")}</h3>
        <div className="grid md:grid-cols-2 gap-5">
          <F label={t("Title")} value={form.title} onChange={(v) => set("title", v)} />
          <F label={t("Publication / channel")} value={form.outlet} onChange={(v) => set("outlet", v)} />
          <label className="block">
            <span className="block font-label-caps text-label-caps text-on-surface-variant uppercase mb-2">{t("Type")}</span>
            <Select value={form.kind} onChange={(e) => set("kind", e.target.value)}>
              {KINDS.map(([v, l]) => (
                <option key={v} value={v}>
                  {t(l)}
                </option>
              ))}
            </Select>
          </label>
          <F label={t("Date")} type="date" value={form.published_on} onChange={(v) => set("published_on", v)} />
          <F label={t("Link (article or YouTube URL)")} type="url" value={form.url} onChange={(v) => set("url", v)} />
          <F label={t("Image URL (optional)")} type="url" value={form.image_url} onChange={(v) => set("image_url", v)} />
        </div>
        <F label={t("Short summary (optional)")} textarea value={form.summary} onChange={(v) => set("summary", v)} />
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={form.is_featured} onChange={(e) => set("is_featured", e.target.checked)} />
          {t("Show as the featured story at the top of the Press page")}
        </label>
        <div className="flex gap-3">
          <button type="button" disabled={saving} onClick={save} className={buttonClass({ size: "sm" })}>
            {saving ? t("Saving…") : editingId ? t("Save changes") : t("Add to Press page")}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY);
              }}
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              {t("Cancel")}
            </button>
          )}
        </div>
      </section>

      <section>
        {loading ? (
          <ListRowSkeleton />
        ) : items.length === 0 ? (
          <p className="text-on-surface-variant">{t("No press items yet. The Press page shows sample entries until you add one.")}</p>
        ) : (
          <ul className="divide-y divide-primary/10 border-t border-b border-primary/10">
            {items.map((r) => (
              <li key={r.id} className="flex flex-col md:flex-row md:items-center justify-between gap-3 py-4">
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-widest text-on-surface-variant">
                    {r.outlet} · {t(KINDS.find(([v]) => v === r.kind)?.[1] ?? r.kind)}
                    {r.published_on && ` · ${r.published_on}`}
                    {r.is_featured && <span className="ml-2 text-secondary">★ {t("Featured")}</span>}
                  </p>
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline break-words">
                    {r.title}
                  </a>
                </div>
                <div className="flex gap-4 text-xs uppercase tracking-widest shrink-0">
                  <button type="button" onClick={() => edit(r)} className="hover:text-secondary">
                    {t("Edit")}
                  </button>
                  <button type="button" onClick={() => remove(r)} className="text-secondary hover:underline">
                    {t("Delete")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
