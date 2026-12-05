"use client";

import { useLanguage } from "@/lib/i18n";

/**
 * The artwork's price when the admin shows prices (the server only sends one
 * then), otherwise "Price Upon Request". `from` labels a collection's lowest.
 */
export function PriceUponRequest({ className = "", price, from }: { className?: string; price?: number | null; from?: boolean }) {
  const { t, formatUsd } = useLanguage();
  if (price != null && price > 0) {
    return (
      <span className={`text-secondary ${className}`}>
        {from ? t("From {price}", { price: formatUsd(price) }) : formatUsd(price)}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-secondary ${className}`}>
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
        lock
      </span>
      {t("Price Upon Request")}
    </span>
  );
}
