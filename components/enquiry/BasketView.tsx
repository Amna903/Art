"use client";

import { track } from "@/lib/analytics";
import { buttonClass } from "@/components/ui/Button";
import { useEffect, useState } from "react";
import Link from "@/components/i18n/Link";
import { useAuth } from "@/lib/auth";
import { useLanguage } from "@/lib/i18n";
import { formatUsd } from "@/lib/i18n/translate";
import { getCart, removeFromCart, cartKey, CART_EVENT, type CartItem } from "@/lib/data/cart";

export function BasketView() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    const sync = () => setItems(getCart());
    sync();
    window.addEventListener(CART_EVENT, sync);
    return () => window.removeEventListener(CART_EVENT, sync);
  }, []);

  const total = items.reduce((sum, i) => sum + i.price, 0);

  return (
    <main className="max-w-2xl mx-auto px-gutter-page py-24">
      <h1 className="font-headline-md text-headline-md mb-8">{t("Your Basket")}</h1>
      {items.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-on-surface-variant mb-6">
            {t("Your basket is empty.")}
          </p>
          <Link href="/artists" className={buttonClass({})}>
            {t("Browse Artists")}
          </Link>
        </div>
      ) : (
        <>
          <ul className="border-t border-primary/10">
            {items.map((item) => (
              <li key={cartKey(item)} className="flex items-center gap-4 py-5 border-b border-primary/10">
                <div className="min-w-0 flex-1">
                  <Link href={item.quoteToken ? `/quote/${item.quoteToken}` : `/artworks/${item.artworkSlug}`} className="font-medium text-primary hover:text-secondary">
                    {item.title}
                  </Link>
                  {item.artist && <p className="text-sm text-on-surface-variant italic">{item.artist}</p>}
                </div>
                <span className="text-primary">{formatUsd(item.price, language)}</span>
                <button
                  onClick={() => removeFromCart(cartKey(item))}
                  aria-label={t("Remove")}
                  className="material-symbols-outlined text-on-surface-variant hover:text-secondary"
                >
                  close
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-baseline justify-between py-6">
            <span className="font-label-caps text-label-caps uppercase text-on-surface-variant">{t("Total")}</span>
            <span className="font-headline-md text-headline-md text-primary">{formatUsd(total, language)}</span>
          </div>
          <Link href="/checkout?basket=1" onClick={() => track({ type: "checkout_start" })} className={buttonClass({ full: true })}>
            {user ? t("Checkout") : t("Sign in to purchase")}
          </Link>
          <p className="mt-3 text-xs text-on-surface-variant text-center">{t("Choose your shipping option on the next step.")}</p>
        </>
      )}
    </main>
  );
}
