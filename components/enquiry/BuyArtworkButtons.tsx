"use client";

import { track } from "@/lib/analytics";
import { useEffect, useState } from "react";
import Link from "@/components/i18n/Link";
import { buttonClass } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth";
import { useLanguage } from "@/lib/i18n";
import { addToCart, cartKey, getCart, CART_EVENT } from "@/lib/data/cart";

/**
 * Buy now / Add to basket at the listed price. Rendered only when the server
 * sent a price (prices public); checkout re-reads the price from the database.
 */
export function BuyArtworkButtons({ slug, title, artist, price, buyLabel }: { slug: string; title: string; artist: string | null; price: number; buyLabel?: string }) {
  const { session, user } = useAuth();
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [inBasket, setInBasket] = useState(false);

  useEffect(() => {
    const key = cartKey({ artworkSlug: slug });
    const sync = () => setInBasket(getCart().some((c) => cartKey(c) === key));
    sync();
    window.addEventListener(CART_EVENT, sync);
    return () => window.removeEventListener(CART_EVENT, sync);
  }, [slug]);

  const buy = async () => {
    setBusy(true);
    setError("");
    track({ type: "checkout_start" });
    const res = await fetch("/api/checkout/artwork", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
      body: JSON.stringify({ slug }),
    });
    const body = await res.json().catch(() => ({}));
    if (body.url) window.location.assign(body.url);
    else {
      setError(body.error ? t(body.error) : t("Unable to start checkout."));
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        {user ? (
          <button type="button" onClick={buy} disabled={busy} className={buttonClass({ full: true })}>
            {busy ? t("Opening secure checkout…") : (buyLabel ?? t("Buy now"))}
          </button>
        ) : (
          <Link href={`/auth?next=${encodeURIComponent(`/artworks/${slug}`)}`} className={buttonClass({ full: true })}>
            {buyLabel ?? t("Sign in to purchase")}
          </Link>
        )}
        {inBasket ? (
          <Link href="/basket" className={buttonClass({ variant: "secondary", full: true })}>
            {t("View basket")}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => addToCart({ artworkSlug: slug, title, artist, price })}
            className={buttonClass({ variant: "secondary", full: true })}
          >
            {t("Add to basket")}
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-secondary">{error}</p>}
    </div>
  );
}
