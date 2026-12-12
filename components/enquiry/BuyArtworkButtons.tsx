"use client";

import { track } from "@/lib/analytics";
import { useEffect, useState } from "react";
import Link from "@/components/i18n/Link";
import { buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/lib/i18n";
import { addToCart, cartKey, getCart, CART_EVENT } from "@/lib/data/cart";

/**
 * Purchase Artwork (→ /checkout, where the buyer picks shipping and pays) /
 * Add to basket at the listed price. Rendered only when the server sent a
 * price (prices public); checkout re-reads the price from the database.
 */
export function BuyArtworkButtons({ slug, title, artist, price, buyLabel }: { slug: string; title: string; artist: string | null; price: number; buyLabel?: string }) {
  const { t } = useLanguage();
  const [inBasket, setInBasket] = useState(false);

  useEffect(() => {
    const key = cartKey({ artworkSlug: slug });
    const sync = () => setInBasket(getCart().some((c) => cartKey(c) === key));
    sync();
    window.addEventListener(CART_EVENT, sync);
    return () => window.removeEventListener(CART_EVENT, sync);
  }, [slug]);

  return (
    <div className="grid grid-cols-2 gap-3">
      <Link
        href={`/checkout?artwork=${encodeURIComponent(slug)}`}
        onClick={() => track({ type: "checkout_start" })}
        className={buttonClass({ full: true })}
      >
        {buyLabel ?? t("Purchase Artwork")}
      </Link>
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
  );
}
