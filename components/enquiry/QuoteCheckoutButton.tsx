"use client";

import { track } from "@/lib/analytics";
import { buttonClass } from "@/components/ui/Button";
import { useEffect, useState } from "react";
import Link from "@/components/i18n/Link";
import { useAuth } from "@/lib/auth";
import { useLanguage } from "@/lib/i18n";
import { addToCart, getCart, CART_EVENT, type CartItem } from "@/lib/data/cart";

export function QuoteCheckoutButton({ quoteToken, item }: { quoteToken: string; item: CartItem }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [inBasket, setInBasket] = useState(false);

  useEffect(() => {
    const sync = () => setInBasket(getCart().some((c) => c.quoteToken === quoteToken));
    sync();
    window.addEventListener(CART_EVENT, sync);
    return () => window.removeEventListener(CART_EVENT, sync);
  }, [quoteToken]);

  if (!user) {
    return (
      <Link
        href={`/auth?next=${encodeURIComponent(`/quote/${quoteToken}`)}`}
        className={buttonClass({})}
      >
        {t("Sign in to purchase")}
      </Link>
    );
  }
  return (
    <div className="mt-7">
      <div className="flex flex-wrap gap-3">
        <Link href={`/checkout?quote=${encodeURIComponent(quoteToken)}`} onClick={() => track({ type: "checkout_start" })} className={buttonClass({})}>
          {t("Purchase Artwork")}
        </Link>
        {inBasket ? (
          <Link href="/basket" className={buttonClass({variant: "secondary"})}>
            {t("View basket")}
          </Link>
        ) : (
          <button
            onClick={() => addToCart(item)}
            className={buttonClass({variant: "secondary"})}
          >
            {t("Add to basket")}
          </button>
        )}
      </div>
    </div>
  );
}
