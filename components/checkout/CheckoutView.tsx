"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/i18n/Link";
import { buttonClass } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth";
import { useLanguage, useRouter } from "@/lib/i18n";
import { track } from "@/lib/analytics";
import { getCart } from "@/lib/data/cart";
import { insuranceFeeUsd } from "@/lib/shipping-insurance";
import { COUNTRY_CODES } from "./countries";
import { carrierName, serviceName } from "@/lib/shipping-names";

/**
 * The buyer's checkout: delivery address → live shipping options (EasyPost)
 * → one secure payment for artwork + shipping (Stripe). Server side:
 * app/api/checkout/route.ts and lib/checkout.ts.
 */

type Item = { slug: string; title: string; price: number; image: string | null };
type Rate = { id: string; carrier: string; service: string; rate: number; days: number | null };
type ItemShipping = { slug: string; shipmentId?: string; rates: Rate[]; error?: string; addressWarning?: string | null };
type Address = { name: string; email: string; phone: string; street1: string; street2: string; city: string; state: string; zip: string; country: string };

const EMPTY: Address = { name: "", email: "", phone: "", street1: "", street2: "", city: "", state: "", zip: "", country: "" };
const SAVED_ADDRESS = "nuart:ship-to";


export function CheckoutView({ artwork, quote, basket, countries }: { artwork: string | null; quote: string | null; basket: boolean; countries: string[] }) {
  const { t, language, formatUsd } = useLanguage();
  const { session, user, loading } = useAuth();
  const router = useRouter();

  const [request, setRequest] = useState<{ quoteTokens: string[]; artworkSlugs: string[] } | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [address, setAddress] = useState<Address>(EMPTY);
  const [shipping, setShipping] = useState<ItemShipping[] | null>(null);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [insure, setInsure] = useState(true);
  const [busy, setBusy] = useState<"rates" | "pay" | null>(null);
  const [error, setError] = useState("");

  const here = useMemo(
    () => `/checkout?${artwork ? `artwork=${encodeURIComponent(artwork)}` : quote ? `quote=${encodeURIComponent(quote)}` : "basket=1"}`,
    [artwork, quote],
  );
  const backTo = artwork ? `/artworks/${artwork}` : quote ? `/quote/${quote}` : "/basket";

  const call = async (body: object) => {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
      body: JSON.stringify({ ...request, ...body }),
    });
    return res.json().catch(() => ({ error: "Something went wrong. Please try again." }));
  };

  // Who is buying what. Signed-out visitors sign in first and come back here.
  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.push(`/auth?next=${encodeURIComponent(here)}`);
      return;
    }
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      let req: { quoteTokens: string[]; artworkSlugs: string[] };
      if (artwork) req = { quoteTokens: [], artworkSlugs: [artwork] };
      else if (quote) req = { quoteTokens: [quote], artworkSlugs: [] };
      else {
        const cart = getCart();
        req = {
          quoteTokens: cart.map((c) => c.quoteToken).filter((x): x is string => !!x),
          artworkSlugs: cart.map((c) => c.artworkSlug).filter((x): x is string => !!x),
        };
      }
      let saved: Partial<Address> = {};
      try {
        saved = JSON.parse(localStorage.getItem(SAVED_ADDRESS) || "{}");
      } catch {}
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
        body: JSON.stringify({ step: "summary", ...req }),
      });
      const body = await res.json().catch(() => ({ error: "Something went wrong. Please try again." }));
      if (cancelled) return;
      setRequest(req);
      if (body.error) setLoadError(body.error);
      else {
        setItems(body.items);
        setAddress({ ...EMPTY, email: body.email ?? "", ...saved });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, user, session?.access_token, artwork, quote, basket, here, router]);

  const countryNames = useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([language], { type: "region" });
    } catch {}
    return (countries.length ? countries : COUNTRY_CODES)
      .map((code) => ({ code, name: names?.of(code) ?? code }))
      .sort((a, b) => a.name.localeCompare(b.name, language));
  }, [countries, language]);

  // Any change to the address means the shipping options must be fetched again.
  const update = (field: keyof Address, value: string) => {
    setAddress((a) => ({ ...a, [field]: value }));
    setShipping(null);
    setChosen({});
    setError("");
  };

  const getRates = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("rates");
    setError("");
    try {
      localStorage.setItem(SAVED_ADDRESS, JSON.stringify(address));
    } catch {}
    const body = await call({ step: "rates", address });
    setBusy(null);
    if (body.error) return setError(t(body.error));
    const list = body.shipping as ItemShipping[];
    setShipping(list);
    // Cheapest option preselected for each artwork.
    setChosen(Object.fromEntries(list.filter((s) => s.rates.length).map((s) => [s.slug, s.rates[0].id])));
  };

  const pay = async () => {
    if (!shipping) return;
    setBusy("pay");
    setError("");
    track({ type: "checkout_start" });
    const selections = Object.fromEntries(shipping.map((s) => [s.slug, { shipmentId: s.shipmentId, rateId: chosen[s.slug] }]));
    const body = await call({ step: "pay", selections, insure, cancelPath: here });
    if (body.url) window.location.assign(body.url);
    else {
      setError(t(body.error || "Unable to start checkout."));
      setBusy(null);
    }
  };

  const subtotal = (items ?? []).reduce((s, i) => s + i.price, 0);
  const rateFor = (slug: string) => shipping?.find((s) => s.slug === slug)?.rates.find((r) => r.id === chosen[slug]);
  const shippingTotal = shipping ? (items ?? []).reduce((s, i) => s + (rateFor(i.slug)?.rate ?? 0), 0) : null;
  const insuranceTotal = insure ? (items ?? []).reduce((s, i) => s + insuranceFeeUsd(i.price), 0) : 0;
  const ready = !!shipping && shipping.every((s) => !s.error && chosen[s.slug]);
  const total = subtotal + (shippingTotal ?? 0) + (shipping ? insuranceTotal : 0);

  const field = "w-full border border-outline-variant bg-transparent px-3 py-3 text-base focus:border-secondary outline-none";
  const label = "block text-xs uppercase tracking-[0.2em] text-on-surface-variant mb-1";

  if (loadError) {
    return (
      <main className="max-w-2xl mx-auto px-gutter-page py-24 text-center">
        <p className="text-on-surface-variant mb-8">{t(loadError)}</p>
        <Link href={backTo} className={buttonClass({})}>{t("Go back")}</Link>
      </main>
    );
  }
  if (!items) {
    return (
      <main className="max-w-container-max mx-auto px-gutter-page py-24">
        <p className="text-on-surface-variant">{t("Loading…")}</p>
      </main>
    );
  }

  return (
    <main className="max-w-container-max mx-auto px-gutter-page pt-12 md:pt-16 pb-24">
      <span className="font-label-caps text-label-caps text-secondary uppercase block mb-3">{t("Secure checkout")}</span>
      <h1 className="font-display-lg text-display-lg text-primary mb-10">{t("Checkout")}</h1>

      <div className="grid gap-12 lg:grid-cols-[1fr_380px] items-start">
        <div className="space-y-12 order-2 lg:order-1">
          {/* 1. Delivery address */}
          <form onSubmit={getRates}>
            <h2 className="font-headline-sm text-headline-sm mb-1">{t("1. Delivery address")}</h2>
            <p className="text-sm text-on-surface-variant mb-6">{t("Where should we deliver your artwork?")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className={label}>{t("Full name")}</span>
                <input className={field} required autoComplete="name" value={address.name} onChange={(e) => update("name", e.target.value)} />
              </label>
              <label>
                <span className={label}>{t("Email")}</span>
                <input className={field} type="email" required autoComplete="email" value={address.email} onChange={(e) => update("email", e.target.value)} />
              </label>
              <label>
                <span className={label}>{t("Phone (for the courier)")}</span>
                <input className={field} type="tel" required autoComplete="tel" value={address.phone} onChange={(e) => update("phone", e.target.value)} />
              </label>
              <label className="sm:col-span-2">
                <span className={label}>{t("Country")}</span>
                <select className={field} required autoComplete="country" value={address.country} onChange={(e) => update("country", e.target.value)}>
                  <option value="">{t("Choose a country")}</option>
                  {countryNames.map((c) => (
                    <option key={c.code} value={c.code}>{c.name}</option>
                  ))}
                </select>
              </label>
              <label className="sm:col-span-2">
                <span className={label}>{t("Street address")}</span>
                <input className={field} required autoComplete="address-line1" value={address.street1} onChange={(e) => update("street1", e.target.value)} />
              </label>
              <label className="sm:col-span-2">
                <span className={label}>{t("Apartment, suite, etc. (optional)")}</span>
                <input className={field} autoComplete="address-line2" value={address.street2} onChange={(e) => update("street2", e.target.value)} />
              </label>
              <label>
                <span className={label}>{t("City")}</span>
                <input className={field} required autoComplete="address-level2" value={address.city} onChange={(e) => update("city", e.target.value)} />
              </label>
              <label>
                <span className={label}>{t("State / region")}</span>
                <input className={field} autoComplete="address-level1" value={address.state} onChange={(e) => update("state", e.target.value)} />
              </label>
              <label>
                <span className={label}>{t("Postcode / ZIP")}</span>
                <input className={field} autoComplete="postal-code" value={address.zip} onChange={(e) => update("zip", e.target.value)} />
              </label>
            </div>
            {!shipping && (
              <button type="submit" disabled={busy === "rates"} className={`${buttonClass({ full: true })} mt-6`}>
                {busy === "rates" ? t("Finding shipping options…") : t("See shipping options")}
              </button>
            )}
          </form>

          {/* 2. Shipping options */}
          {shipping && (
            <section>
              <h2 className="font-headline-sm text-headline-sm mb-1">{t("2. Shipping")}</h2>
              <p className="text-sm text-on-surface-variant mb-6">{t("Live prices from the carriers, from the artist's studio to your door.")}</p>
              <div className="space-y-8">
                {shipping.map((s) => {
                  const item = items.find((i) => i.slug === s.slug);
                  return (
                    <div key={s.slug}>
                      {items.length > 1 && <p className="font-medium mb-3">{item?.title}</p>}
                      {s.addressWarning && <p className="text-sm text-secondary mb-3">{t(s.addressWarning)}</p>}
                      {s.error ? (
                        <div className="border border-outline-variant p-4 text-sm">
                          <p className="mb-2">{t(s.error)}</p>
                          <Link href={`/artworks/${s.slug}`} className="text-secondary underline underline-offset-4">{t("Enquire about this artwork")}</Link>
                        </div>
                      ) : (
                        <fieldset className="space-y-2">
                          <legend className="sr-only">{t("Shipping options")}</legend>
                          {s.rates.map((r) => (
                            <label
                              key={r.id}
                              className={`flex items-center gap-4 border p-4 cursor-pointer transition-colors ${chosen[s.slug] === r.id ? "border-secondary" : "border-outline-variant hover:border-primary/40"}`}
                            >
                              <input
                                type="radio"
                                name={`ship-${s.slug}`}
                                checked={chosen[s.slug] === r.id}
                                onChange={() => setChosen((c) => ({ ...c, [s.slug]: r.id }))}
                                className="accent-[var(--secondary)]"
                              />
                              <span className="flex-1 min-w-0">
                                <span className="block font-medium">{carrierName(r.carrier)} · {serviceName(r.service, r.carrier)}</span>
                                <span className="block text-sm text-on-surface-variant">
                                  {r.days ? t("Estimated {n} business days", { n: r.days }) : t("Delivery time confirmed by the carrier")}
                                </span>
                              </span>
                              <span className="font-medium whitespace-nowrap">{formatUsd(r.rate)}</span>
                            </label>
                          ))}
                        </fieldset>
                      )}
                    </div>
                  );
                })}
              </div>

              <label className="flex items-start gap-3 mt-8 border border-outline-variant p-4 cursor-pointer">
                <input type="checkbox" checked={insure} onChange={(e) => setInsure(e.target.checked)} className="mt-1 accent-[var(--secondary)]" />
                <span className="flex-1">
                  <span className="block font-medium">{t("Insure my shipment")} · {formatUsd(items.reduce((s, i) => s + insuranceFeeUsd(i.price), 0))}</span>
                  <span className="block text-sm text-on-surface-variant">{t("Covers loss or damage in transit, up to $5,000 per artwork.")}</span>
                </span>
              </label>

              <button type="button" onClick={() => setShipping(null)} className="mt-6 text-sm text-secondary underline underline-offset-4">
                {t("Change address")}
              </button>
            </section>
          )}
        </div>

        {/* Order summary */}
        <aside className="order-1 lg:order-2 border border-outline-variant p-6 lg:sticky lg:top-28">
          <h2 className="font-headline-sm text-headline-sm mb-6">{t("Your order")}</h2>
          <ul className="space-y-4 mb-6">
            {items.map((i) => (
              <li key={i.slug} className="flex gap-4 items-center">
                {i.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={i.image} alt="" className="w-16 h-16 object-cover bg-surface-container shrink-0" />
                )}
                <span className="flex-1 min-w-0 text-sm">{i.title}</span>
                <span className="text-sm whitespace-nowrap">{formatUsd(i.price)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 text-sm border-t border-outline-variant pt-4">
            <div className="flex justify-between">
              <dt className="text-on-surface-variant">{t("Artwork")}</dt>
              <dd>{formatUsd(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-on-surface-variant">{t("Shipping")}</dt>
              <dd>{shippingTotal === null ? t("Next step") : formatUsd(shippingTotal)}</dd>
            </div>
            {shipping && insure && (
              <div className="flex justify-between">
                <dt className="text-on-surface-variant">{t("Insurance")}</dt>
                <dd>{formatUsd(insuranceTotal)}</dd>
              </div>
            )}
            <div className="flex justify-between items-baseline border-t border-outline-variant pt-4 mt-4">
              <dt className="font-label-caps text-label-caps uppercase">{t("Total")}</dt>
              <dd className="font-headline-sm text-headline-sm text-secondary">{formatUsd(total)}</dd>
            </div>
          </dl>
          {shipping && (
            <button type="button" onClick={pay} disabled={!ready || busy === "pay"} className={`${buttonClass({ full: true })} mt-6`}>
              {busy === "pay" ? t("Opening secure payment…") : t("Pay {amount}", { amount: formatUsd(total) })}
            </button>
          )}
          {error && <p className="mt-3 text-sm text-secondary">{error}</p>}
          <p className="mt-4 text-xs text-on-surface-variant text-center">{t("Secure payment by Stripe. Your artwork ships as soon as payment is confirmed.")}</p>
        </aside>
      </div>
    </main>
  );
}
