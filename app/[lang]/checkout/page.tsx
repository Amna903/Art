import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { PAYMENTS_ENABLED } from "@/lib/features";
import { CheckoutView } from "@/components/checkout/CheckoutView";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await getI18n(params);
  return { title: t("Checkout | NUA-ARTE"), robots: { index: false } };
}

/**
 * /checkout?artwork=<slug>   Purchase one artwork at its listed price
 * /checkout?quote=<token>    Purchase an admin-quoted artwork
 * /checkout?basket=1         Everything in the basket
 */
export default async function CheckoutPage({ searchParams }: PageProps<"/[lang]/checkout">) {
  if (!PAYMENTS_ENABLED) notFound();
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || null;
  // Countries Stripe/EasyPost may ship to (empty = everywhere).
  const countries = (process.env.STRIPE_SHIPPING_COUNTRIES || "").split(",").map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z]{2}$/.test(c));
  return <CheckoutView artwork={one(q.artwork)} quote={one(q.quote)} basket={!!one(q.basket)} countries={countries} />;
}
