"use client";

import Image from "next/image";
import Link from "@/components/i18n/Link";
import { useLanguage } from "@/lib/i18n";
import { trackingLabel } from "@/lib/tracking-label";

export type BuyerOrderItem = {
  id: string;
  price_usd: number;
  shipping_choice: string | null;
  shipping_paid_usd: number | null;
  insurance_paid_usd: number | null;
  carrier: string | null;
  service: string | null;
  tracking_code: string | null;
  tracking_url: string | null;
  tracking_status: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  artworks: { title: string; slug: string; image_url: string | null } | null;
};

export type BuyerOrder = {
  id: string;
  status: string;
  total_usd: number;
  shipping_usd: number | null;
  insurance_usd: number | null;
  created_at: string;
  order_items: BuyerOrderItem[];
};

const STEPS = ["Paid", "Label created", "In transit", "Out for delivery", "Delivered"] as const;

/** How far along an artwork is, as an index into STEPS. */
function stepOf(item: BuyerOrderItem): number {
  switch (item.tracking_status) {
    case "delivered":
      return 4;
    case "out_for_delivery":
    case "available_for_pickup":
      return 3;
    case "in_transit":
      return 2;
    case "pre_transit":
      return 1;
  }
  if (item.delivered_at) return 4;
  return item.tracking_code ? 1 : 0;
}

/** Problems the courier reported, shown instead of the next step. */
const PROBLEMS = new Set(["return_to_sender", "failure", "cancelled", "error"]);

export function BuyerOrders({ orders }: { orders: BuyerOrder[] }) {
  const { t, formatShortDate, formatUsd } = useLanguage();

  return (
    <div className="space-y-6">
      {orders.map((o) => (
        <article key={o.id} className="border border-primary/10">
          <header className="flex flex-wrap items-baseline justify-between gap-3 px-5 py-3 border-b border-primary/10 bg-surface-container-low text-xs uppercase tracking-widest text-on-surface-variant">
            <span>
              {t("Order")} <span className="font-mono normal-case">{o.id.slice(0, 8)}</span> · {formatShortDate(o.created_at)}
            </span>
            <span className="text-primary">{formatUsd(Number(o.total_usd))}</span>
          </header>

          {o.order_items.map((i) => {
            const step = stepOf(i);
            const problem = i.tracking_status && PROBLEMS.has(i.tracking_status);
            return (
              <div key={i.id} className="p-5 space-y-5">
                <div className="flex gap-4">
                  {i.artworks?.image_url && (
                    <Image
                      src={i.artworks.image_url}
                      alt={i.artworks.title}
                      width={72}
                      height={72}
                      className="w-[72px] h-[72px] object-cover bg-surface-container"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-primary font-medium">{i.artworks?.title ?? t("Artwork")}</p>
                    <p className="text-sm text-on-surface-variant">{formatUsd(Number(i.price_usd))}</p>
                    {i.shipping_choice && (
                      <p className="text-xs text-on-surface-variant mt-1">
                        {t("Shipping")}: {i.shipping_choice}
                        {i.shipping_paid_usd != null && ` · ${formatUsd(Number(i.shipping_paid_usd))}`}
                        {Number(i.insurance_paid_usd) > 0 && ` · ${t("Insured")}`}
                      </p>
                    )}
                  </div>
                </div>

                {o.status === "refunded" ? (
                  <p className="text-sm text-on-surface-variant">{t("This order was refunded.")}</p>
                ) : (
                  <>
                    <ol className="grid grid-cols-5 gap-1" aria-label={t("Shipping progress")}>
                      {STEPS.map((label, n) => {
                        const done = n <= step;
                        return (
                          <li key={label} className="space-y-2" aria-current={n === step ? "step" : undefined}>
                            <div className={`h-1 ${done ? (n === 4 ? "bg-green-700" : "bg-secondary") : "bg-primary/10"}`} />
                            <p
                              className={`text-[10px] sm:text-xs uppercase tracking-wider leading-tight ${
                                n === step ? "text-primary font-medium" : done ? "text-on-surface-variant" : "text-on-surface-variant/50"
                              }`}
                            >
                              {t(label)}
                            </p>
                          </li>
                        );
                      })}
                    </ol>

                    {problem && (
                      <p className="text-sm text-red-700">
                        {t(trackingLabel(i.tracking_status!))}. {t("We are looking into it and will contact you.")}
                      </p>
                    )}

                    <div className="text-sm text-on-surface-variant space-y-1">
                      {i.tracking_code ? (
                        <p>
                          {[i.carrier, i.service].filter(Boolean).join(" ")} · {t("Tracking")}:{" "}
                          {i.tracking_url ? (
                            <a href={i.tracking_url} target="_blank" rel="noreferrer" className="underline underline-offset-4 text-secondary font-mono">
                              {i.tracking_code}
                            </a>
                          ) : (
                            <span className="font-mono">{i.tracking_code}</span>
                          )}
                        </p>
                      ) : (
                        <p>{t("Payment confirmed. We are preparing your artwork for shipping.")}</p>
                      )}
                      {i.delivered_at ? (
                        <p>{t("Delivered on {date}", { date: formatShortDate(i.delivered_at) })}</p>
                      ) : i.shipped_at ? (
                        <p>{t("Shipped on {date}", { date: formatShortDate(i.shipped_at) })}</p>
                      ) : null}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </article>
      ))}
      <p className="text-xs text-on-surface-variant">
        {t("Turn on notifications above to hear when your artwork ships and arrives.")}{" "}
        <Link href="/shipping" className="underline underline-offset-4">
          {t("Shipping & delivery information")}
        </Link>
      </p>
    </div>
  );
}
