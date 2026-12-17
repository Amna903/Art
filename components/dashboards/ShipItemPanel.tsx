"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import { buttonClass } from "@/components/ui/Button";
import { F } from "./FormField";

type Rate = { id: string; carrier: string; service: string; rate: string; currency: string; days: number | null };
type From = { name: string; company?: string | null; phone: string; email?: string | null; street1: string; street2?: string | null; city: string; state?: string | null; zip?: string | null; country: string };

const EMPTY_FROM: From = { name: "", phone: "", street1: "", city: "", country: "" };

async function post<T>(path: string, body: unknown): Promise<T & { error?: string; needsFrom?: boolean; needsTo?: boolean }> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
    body: JSON.stringify(body),
  });
  return res.json().catch(() => ({ error: "Request failed." }));
}

/** Get EasyPost rates for one sold artwork and buy a label. */
export function ShipItemPanel({ orderItemId, onShipped }: { orderItemId: string; onShipped: () => void }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState<From | null>(null);
  const [to, setTo] = useState<From | null>(null);
  // Which address the admin is correcting, if any.
  const [editing, setEditing] = useState<"from" | "to" | null>(null);
  const [shipmentId, setShipmentId] = useState<string | null>(null);
  const [rates, setRates] = useState<Rate[]>([]);
  const [messages, setMessages] = useState<string[]>([]);
  const [addressWarning, setAddressWarning] = useState<string | null>(null);
  const [rateId, setRateId] = useState<string>("");
  const [insure, setInsure] = useState(true);

  const getRates = async (fix?: { from?: From; to?: From }) => {
    setBusy(true);
    setError(null);
    const res = await post<{ shipmentId: string; from: From; to: From; rates: Rate[]; messages: string[]; addressWarning: string | null }>("/api/admin/shipping/rates", {
      orderItemId,
      from: fix?.from,
      to: fix?.to,
    });
    setBusy(false);
    if (res.error) {
      setError(res.error);
      if (res.needsFrom) {
        setFrom(fix?.from ?? EMPTY_FROM);
        setEditing("from");
      } else if (res.needsTo) {
        setTo(fix?.to ?? EMPTY_FROM);
        setEditing("to");
      }
      return;
    }
    setFrom(res.from);
    setTo(res.to);
    setAddressWarning(res.addressWarning);
    setEditing(null);
    setShipmentId(res.shipmentId);
    setRates(res.rates);
    setMessages(res.messages);
    setRateId(res.rates[0]?.id ?? "");
  };

  const buy = async () => {
    if (!shipmentId || !rateId) return;
    setBusy(true);
    setError(null);
    const res = await post<{ tracking_code: string | null }>("/api/admin/shipping/buy", { orderItemId, shipmentId, rateId, insure });
    setBusy(false);
    if (res.error) return setError(res.error);
    onShipped();
  };

  const draft = editing === "to" ? to : from;
  const set = (k: keyof From) => (v: string) =>
    (editing === "to" ? setTo : setFrom)({ ...(draft ?? EMPTY_FROM), [k]: v });

  return (
    <div className="mt-2 border border-primary/10 p-4 space-y-3 text-sm">
      {editing && draft ? (
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-widest text-on-surface-variant">
            {editing === "to" ? t("Buyer delivery address") : t("Artist pickup address")}
          </p>
          {editing === "to" && (
            <p className="text-xs text-on-surface-variant">
              {t("Saved on the order, so the buyer sees the corrected address. Confirm it with the buyer first.")}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <F label={t("Name")} value={draft.name} onChange={set("name")} />
            <F label={t("Phone")} value={draft.phone ?? ""} onChange={set("phone")} />
            <F label={t("Street address")} value={draft.street1} onChange={set("street1")} />
            <F label={t("Apartment, suite (optional)")} value={draft.street2 ?? ""} onChange={set("street2")} />
            <F label={t("City")} value={draft.city} onChange={set("city")} />
            <F label={t("State / region (optional)")} value={draft.state ?? ""} onChange={set("state")} />
            <F label={t("Postal code (optional)")} value={draft.zip ?? ""} onChange={set("zip")} />
            <F label={t("Country code (e.g. NG)")} value={draft.country} onChange={set("country")} />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => getRates(editing === "to" ? { to: draft } : { from: draft })}
              className={buttonClass({ size: "sm" })}
            >
              {busy ? t("Loading…") : t("Save address & get rates")}
            </button>
            {shipmentId === null && from && to && (
              <button type="button" disabled={busy} onClick={() => getRates()} className="text-xs underline text-on-surface-variant">
                {t("Cancel")}
              </button>
            )}
          </div>
        </div>
      ) : !shipmentId ? (
        <button type="button" disabled={busy} onClick={() => getRates()} className={buttonClass({ size: "sm" })}>
          {busy ? t("Loading…") : t("Get shipping rates")}
        </button>
      ) : (
        <div className="space-y-3">
          {from && (
            <p className="text-on-surface-variant">
              {t("Ships from")}: {[from.name, from.street1, from.city, from.country].filter(Boolean).join(", ")}{" "}
              <button type="button" className="underline hover:text-secondary" onClick={() => { setEditing("from"); setShipmentId(null); }}>
                {t("Change")}
              </button>
            </p>
          )}
          {to && (
            <p className="text-on-surface-variant">
              {t("Ships to")}: {[to.name, to.street1, to.street2, to.city, to.state, to.zip, to.country].filter(Boolean).join(", ")}{" "}
              <button type="button" className="underline hover:text-secondary" onClick={() => { setEditing("to"); setShipmentId(null); }}>
                {t("Change")}
              </button>
            </p>
          )}
          {addressWarning && <p className="text-xs text-error">⚠ {addressWarning}</p>}
          {rates.length === 0 ? (
            <p className="text-on-surface-variant">{t("No carrier offered a rate for this shipment.")}</p>
          ) : (
            <ul className="space-y-1">
              {rates.map((r) => (
                <li key={r.id}>
                  <label className="flex items-center gap-2">
                    <input type="radio" name={`rate-${orderItemId}`} checked={rateId === r.id} onChange={() => setRateId(r.id)} />
                    <span className="text-primary">{r.carrier} · {r.service}</span>
                    <span className="ml-auto">{r.rate} {r.currency}</span>
                    {r.days != null && <span className="text-on-surface-variant text-xs">{t("{n} days", { n: r.days })}</span>}
                  </label>
                </li>
              ))}
            </ul>
          )}
          {messages.length > 0 && <p className="text-xs text-on-surface-variant">{messages.join(" · ")}</p>}
          <label className="flex items-center gap-2 text-xs text-on-surface-variant">
            <input type="checkbox" checked={insure} onChange={(e) => setInsure(e.target.checked)} />
            {t("Insure for the sale price (EasyPost covers up to $5,000)")}
          </label>
          <div className="flex gap-3">
            <button type="button" disabled={busy || !rateId} onClick={buy} className={buttonClass({ size: "sm" })}>
              {busy ? t("Buying…") : t("Buy label")}
            </button>
            <button type="button" disabled={busy} onClick={() => getRates()} className="text-xs underline text-on-surface-variant">
              {t("Refresh rates")}
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-xs text-error">{t(error)}</p>}
    </div>
  );
}
