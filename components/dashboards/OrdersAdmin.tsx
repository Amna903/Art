"use client";

import { useLanguage } from "@/lib/i18n";
import { trackingLabel } from "@/lib/tracking-label";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import { ListRowSkeleton } from "@/components/ui/Skeleton";
import { ShipItemPanel } from "./ShipItemPanel";

type Order = Database["public"]["Tables"]["orders"]["Row"] & {
  stripe_checkout_session_id?: string | null;
  order_items?: {
    id: string;
    artwork_id: string;
    price_usd: number;
    carrier: string | null;
    service: string | null;
    tracking_code: string | null;
    tracking_url: string | null;
    label_url: string | null;
    shipping_cost_usd: number | null;
    tracking_status: string | null;
    // What the buyer chose and paid for at checkout.
    shipping_choice?: string | null;
    shipping_paid_usd?: number | null;
    insurance_paid_usd?: number | null;
    label_error?: string | null;
    artworks: { title: string; slug: string } | null;
  }[];
};
type OrderStatus = Order["status"];
// Written by the Stripe webhook when a payment completes.
type Buyer = { name?: string | null; email?: string | null; phone?: string | null; address?: Record<string, string | null> | null };

const STATUSES: OrderStatus[] = ["pending", "paid", "shipped", "delivered", "completed", "cancelled"] as OrderStatus[];
const STATUS_STYLE: Record<string, string> = {
  paid: "bg-green-600/10 text-green-700 border-green-600/30",
  shipped: "bg-secondary/10 text-secondary border-secondary/30",
  delivered: "bg-green-700/10 text-green-800 border-green-700/30",
  completed: "bg-primary/10 text-primary border-primary/30",
  pending: "text-on-surface-variant border-primary/20",
  cancelled: "text-on-surface-variant/60 border-primary/10",
};

export function OrdersAdmin() {
  const { t, formatShortDate, formatUsd } = useLanguage();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  // Abandoned checkouts are noise for day-to-day fulfilment.
  const [showAll, setShowAll] = useState(false);
  // Order item whose shipping panel is open.
  const [shipping, setShipping] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(id, artwork_id, price_usd, carrier, service, tracking_code, tracking_url, label_url, shipping_cost_usd, tracking_status, shipping_choice, shipping_paid_usd, insurance_paid_usd, label_error, artworks(title, slug))")
      .order("created_at", { ascending: false });
    setOrders((data as Order[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  // Ask EasyPost for a parcel's latest status (the webhook normally does this).
  const [refreshing, setRefreshing] = useState<string | null>(null);
  const refreshTracking = async (orderItemId: string) => {
    setRefreshing(orderItemId);
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/admin/shipping/track", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
      body: JSON.stringify({ orderItemId }),
    });
    const body = await res.json().catch(() => ({}));
    setRefreshing(null);
    if (body.error) alert(t(body.error));
    load();
  };

  const setStatus = async (id: string, status: OrderStatus) => {
    await supabase.from("orders").update({ status }).eq("id", id);
    load();
  };

  const visible = showAll ? orders : orders.filter((o) => o.status !== "pending" && o.status !== "cancelled");
  const received = orders
    .filter((o) => o.status !== "pending" && o.status !== "cancelled")
    .reduce((s, o) => s + Number(o.total_usd), 0);
  const stripeBase = `https://dashboard.stripe.com${process.env.NEXT_PUBLIC_STRIPE_LIVE === "true" ? "" : "/test"}`;

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <p className="text-sm text-on-surface-variant">
          {t("Payments received")}: <span className="text-primary font-medium">{formatUsd(received)}</span>
        </p>
        <label className="flex items-center gap-2 text-xs uppercase tracking-widest text-on-surface-variant">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
          {t("Show unpaid & cancelled")}
        </label>
      </div>

      {loading ? (
        <ListRowSkeleton count={4} />
      ) : visible.length === 0 ? (
        <p className="text-on-surface-variant text-sm">{t("No orders yet.")}</p>
      ) : (
        <ul className="space-y-4">
          {visible.map((o) => {
            const buyer = (o.shipping_address ?? null) as Buyer | null;
            const address = buyer?.address ? Object.values(buyer.address).filter(Boolean).join(", ") : "";
            return (
              <li key={o.id} className="border border-primary/10 p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-xs text-primary">{o.id.slice(0, 8)}…</span>
                  <span className="text-xs text-on-surface-variant">{formatShortDate(o.created_at)}</span>
                  <span className="ml-auto font-medium">{formatUsd(Number(o.total_usd))}</span>
                  <select
                    value={o.status}
                    onChange={(e) => setStatus(o.id, e.target.value as OrderStatus)}
                    className={`border text-xs px-2 py-1 uppercase tracking-widest bg-transparent ${STATUS_STYLE[o.status] ?? ""}`}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {t(s)}
                      </option>
                    ))}
                  </select>
                </div>

                <ul className="text-sm space-y-2">
                  {o.order_items?.map((i) => (
                    <li key={i.id}>
                      <div className="flex flex-wrap justify-between gap-3">
                        <span>{i.artworks?.title ?? i.artwork_id.slice(0, 8)}</span>
                        <span className="text-on-surface-variant">{formatUsd(Number(i.price_usd))}</span>
                      </div>
                      {i.shipping_choice && (
                        <p className="text-xs text-on-surface-variant mt-1">
                          {t("Buyer paid shipping")}: {i.shipping_choice} · {formatUsd(Number(i.shipping_paid_usd ?? 0))}
                          {Number(i.insurance_paid_usd) > 0 && ` · ${t("insured")} (${formatUsd(Number(i.insurance_paid_usd))})`}
                        </p>
                      )}
                      {!i.tracking_code && i.label_error && (
                        <p className="text-xs text-secondary mt-1">
                          {t("Automatic label failed")}: {i.label_error}
                        </p>
                      )}
                      {i.tracking_code ? (
                        <p className="text-xs text-on-surface-variant mt-1">
                          {i.tracking_status && (
                            <span className={`mr-2 uppercase tracking-widest ${i.tracking_status === "delivered" ? "text-green-700" : "text-secondary"}`}>
                              {t(trackingLabel(i.tracking_status))}
                            </span>
                          )}
                          {i.carrier} {i.service} · {t("Tracking")}:{" "}
                          {i.tracking_url ? (
                            <a href={i.tracking_url} target="_blank" rel="noreferrer" className="underline hover:text-secondary">{i.tracking_code}</a>
                          ) : (
                            i.tracking_code
                          )}
                          {i.shipping_cost_usd != null && ` · ${formatUsd(Number(i.shipping_cost_usd))}`}
                          {i.label_url && (
                            <>
                              {" · "}
                              <a href={i.label_url} target="_blank" rel="noreferrer" className="underline hover:text-secondary">{t("Print label")}</a>
                            </>
                          )}
                          {i.tracking_status !== "delivered" && (
                            <>
                              {" · "}
                              <button type="button" onClick={() => refreshTracking(i.id)} disabled={refreshing === i.id} className="underline hover:text-secondary disabled:opacity-50">
                                {refreshing === i.id ? t("Checking…") : t("Refresh tracking")}
                              </button>
                            </>
                          )}
                        </p>
                      ) : (o.status === "paid" || o.status === "shipped") ? (
                        shipping === i.id ? (
                          <ShipItemPanel orderItemId={i.id} onShipped={() => { setShipping(null); load(); }} />
                        ) : (
                          <button type="button" onClick={() => setShipping(i.id)} className="mt-1 text-xs uppercase tracking-widest underline text-on-surface-variant hover:text-secondary">
                            {t("Ship with EasyPost")}
                          </button>
                        )
                      ) : null}
                    </li>
                  ))}
                </ul>

                {buyer && (
                  <div className="text-sm text-on-surface-variant border-t border-primary/5 pt-3 grid gap-1 sm:grid-cols-2">
                    <p>
                      <span className="text-primary">{buyer.name || t("Buyer")}</span>
                      {buyer.email && (
                        <>
                          {" · "}
                          <a href={`mailto:${buyer.email}`} className="underline hover:text-secondary">
                            {buyer.email}
                          </a>
                        </>
                      )}
                      {buyer.phone && ` · ${buyer.phone}`}
                    </p>
                    {address && <p>{t("Ship to")}: {address}</p>}
                  </div>
                )}

                {o.stripe_checkout_session_id && o.status !== "pending" && o.status !== "cancelled" && (
                  <a
                    href={`${stripeBase}/search?query=${o.stripe_checkout_session_id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs uppercase tracking-widest underline text-on-surface-variant hover:text-secondary"
                  >
                    {t("View payment in Stripe")}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
