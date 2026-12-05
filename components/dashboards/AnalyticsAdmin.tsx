"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import { buttonClass } from "@/components/ui/Button";

type Row = Record<string, string | number | null>;
type Report = {
  visitors: number;
  returning_visitors: number;
  page_views: number;
  artwork_views: number;
  artist_views: number;
  price_requests: number;
  add_to_cart: number;
  cart_visitors: number;
  checkouts: number;
  abandoned_carts: number;
  purchases: number;
  revenue_usd: number;
  daily: { day: string; visitors: number; artwork_views: number }[];
  top_artworks: Row[];
  top_artists: Row[];
  countries: Row[];
  cities: Row[];
  sources: Row[];
};
type Campaign = Database["public"]["Tables"]["analytics_campaigns"]["Row"];
type Range = { from: Date; to: Date };

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const previous = (r: Range): Range => ({ from: new Date(+r.from - (+r.to - +r.from)), to: r.from });

function preset(kind: "today" | "7d" | "30d" | "month" | "90d"): Range {
  const today = startOfDay(new Date());
  const tomorrow = new Date(+today + DAY);
  if (kind === "today") return { from: today, to: tomorrow };
  if (kind === "month") return { from: new Date(today.getFullYear(), today.getMonth(), 1), to: tomorrow };
  const days = kind === "7d" ? 7 : kind === "30d" ? 30 : 90;
  return { from: new Date(+tomorrow - days * DAY), to: tomorrow };
}

async function fetchReport(r: Range): Promise<Report | null> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`/api/admin/analytics?from=${r.from.toISOString()}&to=${r.to.toISOString()}`, {
    headers: { Authorization: `Bearer ${session?.access_token ?? ""}` },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) {
    toast.error(json?.error ?? "Could not load analytics.");
    return null;
  }
  return json as Report;
}

const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(1)}%` : "—");

/** Admin analytics: traffic, funnel, top works, geography and campaigns. */
export function AnalyticsAdmin() {
  const { t, formatUsd } = useLanguage();
  const [range, setRange] = useState<Range>(() => preset("30d"));
  const [compare, setCompare] = useState(true);
  const [report, setReport] = useState<Report | null>(null);
  const [prev, setPrev] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [cur, before] = await Promise.all([fetchReport(range), compare ? fetchReport(previous(range)) : Promise.resolve(null)]);
    setReport(cur);
    setPrev(before);
    setLoading(false);
  }, [range, compare]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const delta = (key: keyof Report) => {
    if (!report || !prev) return null;
    const a = Number(report[key]);
    const b = Number(prev[key]);
    if (!b) return a ? "new" : null;
    const d = ((a - b) / b) * 100;
    return `${d >= 0 ? "+" : ""}${d.toFixed(0)}%`;
  };

  const r = report;
  const tiles: [string, keyof Report, (n: number) => string][] = [
    ["Unique visitors", "visitors", String],
    ["Returning visitors", "returning_visitors", String],
    ["Page views", "page_views", String],
    ["Artwork views", "artwork_views", String],
    ["Price requests", "price_requests", String],
    ["Added to basket", "add_to_cart", String],
    ["Abandoned baskets", "abandoned_carts", String],
    ["Purchases", "purchases", String],
    ["Revenue", "revenue_usd", (n) => formatUsd(n)],
  ];

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end gap-3">
        {(
          [
            ["today", "Today"],
            ["7d", "Last 7 days"],
            ["30d", "Last 30 days"],
            ["month", "This month"],
            ["90d", "Last 90 days"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setRange(preset(k))} className={buttonClass({ size: "sm", variant: "secondary" })}>
            {t(label)}
          </button>
        ))}
        <label className="text-xs text-on-surface-variant flex flex-col gap-1">
          {t("From")}
          <input type="date" className="bg-transparent border border-primary/20 px-2 py-1" value={iso(range.from)}
            onChange={(e) => e.target.value && setRange({ ...range, from: parseDay(e.target.value) })} />
        </label>
        <label className="text-xs text-on-surface-variant flex flex-col gap-1">
          {t("To")}
          <input type="date" className="bg-transparent border border-primary/20 px-2 py-1" value={iso(new Date(+range.to - DAY))}
            onChange={(e) => e.target.value && setRange({ ...range, to: new Date(+parseDay(e.target.value) + DAY) })} />
        </label>
        <label className="flex items-center gap-2 text-xs text-on-surface-variant">
          <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
          {t("Compare with previous period")}
        </label>
        {loading && <span className="text-xs text-on-surface-variant">{t("Loading…")}</span>}
      </div>

      {r && (
        <>
          <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {tiles.map(([label, key, fmt]) => {
              const d = delta(key);
              return (
                <div key={key} className="border border-primary/10 p-4">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-on-surface-variant">{t(label)}</p>
                  <p className="font-display text-2xl text-primary mt-1">{fmt(Number(r[key]))}</p>
                  {d && <p className={"text-xs " + (d.startsWith("-") ? "text-error" : "text-secondary")}>{d} {t("vs previous")}</p>}
                </div>
              );
            })}
          </section>

          <section>
            <h3 className="text-xs uppercase tracking-[0.2em] text-secondary mb-3">{t("Conversion")}</h3>
            <table className="w-full text-sm">
              <tbody>
                {(
                  [
                    ["Visitors who viewed an artwork", r.artwork_views, r.visitors, "views per visitor"],
                    ["Price requests / artwork views", r.price_requests, r.artwork_views, null],
                    ["Added to basket / artwork views", r.add_to_cart, r.artwork_views, null],
                    ["Checkouts / basket visitors", r.checkouts, r.cart_visitors, null],
                    ["Purchases / visitors", r.purchases, r.visitors, null],
                    ["Purchases / checkouts", r.purchases, r.checkouts, null],
                  ] as const
                ).map(([label, a, b, note]) => (
                  <tr key={label} className="border-b border-primary/5">
                    <td className="py-2">{t(label)}</td>
                    <td className="py-2 text-right text-on-surface-variant">{a} / {b}</td>
                    <td className="py-2 text-right text-primary w-24">{note ? (b ? (a / b).toFixed(1) : "—") : pct(a, b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {r.daily.length > 0 && (
            <section>
              <h3 className="text-xs uppercase tracking-[0.2em] text-secondary mb-3">{t("Visitors per day")}</h3>
              <div className="flex items-end gap-[2px] h-32 border-b border-primary/10">
                {r.daily.map((d) => {
                  const max = Math.max(...r.daily.map((x) => x.visitors), 1);
                  return (
                    <div key={d.day} title={`${d.day}: ${d.visitors} ${t("visitors")}, ${d.artwork_views} ${t("artwork views")}`}
                      className="flex-1 bg-secondary/70 hover:bg-secondary min-h-[2px]" style={{ height: `${(d.visitors / max) * 100}%` }} />
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] text-on-surface-variant mt-1">
                <span>{r.daily[0].day}</span>
                <span>{r.daily[r.daily.length - 1].day}</span>
              </div>
            </section>
          )}

          <div className="grid md:grid-cols-2 gap-10">
            <List title={t("Most viewed artworks")} rows={r.top_artworks} cols={[["title", "slug"], ["artist"], ["views"]]} />
            <List title={t("Most viewed artists")} rows={r.top_artists} cols={[["name", "slug"], ["views"]]} />
            <List title={t("Countries")} rows={r.countries} cols={[["country"], ["visitors"]]} />
            <List title={t("Cities")} rows={r.cities} cols={[["city"], ["country"], ["visitors"]]} />
            <List title={t("Traffic sources & campaigns")} rows={r.sources} cols={[["source"], ["visitors"]]} />
          </div>
        </>
      )}

      <Campaigns />
    </div>
  );
}

function List({ title, rows, cols }: { title: string; rows: Row[]; cols: string[][] }) {
  const { t } = useLanguage();
  return (
    <section>
      <h3 className="text-xs uppercase tracking-[0.2em] text-secondary mb-3">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-on-surface-variant">{t("No data yet.")}</p>
      ) : (
        <table className="w-full text-sm">
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-primary/5">
                {cols.map((keys, j) => (
                  <td key={j} className={"py-1.5 " + (j === cols.length - 1 ? "text-right text-primary" : "text-on-surface-variant")}>
                    {keys.map((k) => row[k]).find((v) => v != null && v !== "") ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

const EMPTY = { name: "", kind: "campaign" as const, starts_on: "", ends_on: "", utm_campaign: "" };

/** Exhibitions and campaigns, each compared before / during / after. */
function Campaigns() {
  const { t, formatUsd } = useLanguage();
  const [list, setList] = useState<Campaign[]>([]);
  const [form, setForm] = useState<{ name: string; kind: "campaign" | "exhibition"; starts_on: string; ends_on: string; utm_campaign: string }>(EMPTY);
  const [open, setOpen] = useState<string | null>(null);
  const [cmp, setCmp] = useState<(Report | null)[] | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from("analytics_campaigns").select("*").order("starts_on", { ascending: false });
    setList(data ?? []);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const add = async () => {
    if (!form.name.trim() || !form.starts_on || !form.ends_on) return toast.error(t("Name, start and end dates are required."));
    if (form.ends_on < form.starts_on) return toast.error(t("The end date is before the start date."));
    const { error } = await supabase.from("analytics_campaigns").insert({ ...form, name: form.name.trim(), utm_campaign: form.utm_campaign.trim() || null });
    if (error) return toast.error(t("Could not save. Please try again."));
    setForm(EMPTY);
    void load();
  };

  const remove = async (id: string) => {
    if (!confirm(t("Delete this campaign?"))) return;
    await supabase.from("analytics_campaigns").delete().eq("id", id);
    void load();
  };

  const compare = async (c: Campaign) => {
    setOpen(c.id);
    setCmp(null);
    // Before and after are windows as long as the campaign itself.
    const during: Range = { from: parseDay(c.starts_on), to: new Date(+parseDay(c.ends_on) + DAY) };
    const len = +during.to - +during.from;
    const before: Range = { from: new Date(+during.from - len), to: during.from };
    const after: Range = { from: during.to, to: new Date(+during.to + len) };
    setCmp(await Promise.all([fetchReport(before), fetchReport(during), fetchReport(after)]));
  };

  const metrics: [string, keyof Report, boolean?][] = [
    ["Unique visitors", "visitors"],
    ["Artwork views", "artwork_views"],
    ["Price requests", "price_requests"],
    ["Added to basket", "add_to_cart"],
    ["Purchases", "purchases"],
    ["Revenue", "revenue_usd", true],
  ];

  return (
    <section className="space-y-4 border-t border-primary/10 pt-8">
      <h3 className="text-xs uppercase tracking-[0.2em] text-secondary">{t("Exhibitions & campaigns")}</h3>
      <p className="text-sm text-on-surface-variant">
        {t("Add a campaign or exhibition with its dates to compare the period before, during and after it. To see which visitors it brought, use links tagged with ?utm_campaign=… in ads, emails and posts.")}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <input placeholder={t("Name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="bg-transparent border border-primary/20 px-2 py-1 text-sm" />
        <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "campaign" | "exhibition" })}
          className="bg-transparent border border-primary/20 px-2 py-1 text-sm">
          <option value="campaign">{t("Campaign")}</option>
          <option value="exhibition">{t("Exhibition")}</option>
        </select>
        <input type="date" value={form.starts_on} onChange={(e) => setForm({ ...form, starts_on: e.target.value })}
          className="bg-transparent border border-primary/20 px-2 py-1 text-sm" />
        <input type="date" value={form.ends_on} onChange={(e) => setForm({ ...form, ends_on: e.target.value })}
          className="bg-transparent border border-primary/20 px-2 py-1 text-sm" />
        <input placeholder={t("utm_campaign (optional)")} value={form.utm_campaign} onChange={(e) => setForm({ ...form, utm_campaign: e.target.value })}
          className="bg-transparent border border-primary/20 px-2 py-1 text-sm" />
        <button type="button" onClick={add} className={buttonClass({ size: "sm" })}>{t("Add")}</button>
      </div>

      <ul className="space-y-3">
        {list.map((c) => (
          <li key={c.id} className="border border-primary/10 p-4 text-sm space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-primary">{c.name}</span>
              <span className="text-xs uppercase tracking-widest text-on-surface-variant">{t(c.kind === "exhibition" ? "Exhibition" : "Campaign")}</span>
              <span className="text-on-surface-variant">{c.starts_on} → {c.ends_on}</span>
              {c.utm_campaign && <span className="text-xs text-on-surface-variant">utm: {c.utm_campaign}</span>}
              <button type="button" onClick={() => compare(c)} className="ml-auto underline hover:text-secondary">{t("Before / during / after")}</button>
              <button type="button" onClick={() => remove(c.id)} className="text-xs text-error underline">{t("Delete")}</button>
            </div>
            {open === c.id && (
              cmp ? (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-[0.2em] text-on-surface-variant">
                      <th className="text-left py-1"></th>
                      <th className="text-right">{t("Before")}</th>
                      <th className="text-right">{t("During")}</th>
                      <th className="text-right">{t("After")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map(([label, key, money]) => (
                      <tr key={key} className="border-b border-primary/5">
                        <td className="py-1.5">{t(label)}</td>
                        {cmp.map((rep, i) => (
                          <td key={i} className="text-right">{rep ? (money ? formatUsd(Number(rep[key])) : String(rep[key])) : "—"}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-xs text-on-surface-variant">{t("Loading…")}</p>
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
