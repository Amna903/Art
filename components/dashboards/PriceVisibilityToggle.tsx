"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import { pingRevalidate } from "@/lib/utils/revalidate";

/**
 * Site-wide switch: show artwork prices to visitors, or "Price Upon Request".
 * Stored in site_settings and enforced in the database (public_artwork_prices),
 * so a hidden price is never sent to the browser.
 */
export function PriceVisibilityToggle() {
  const { t } = useLanguage();
  const [show, setShow] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("site_settings")
      .select("show_prices")
      .maybeSingle()
      .then(({ data }) => setShow(data?.show_prices ?? false));
  }, []);

  async function toggle() {
    if (show === null) return;
    const next = !show;
    setSaving(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("site_settings")
      .update({ show_prices: next })
      .eq("id", true)
      .select("show_prices")
      .maybeSingle();
    if (err || !data) {
      setError(t("Could not save. Please try again."));
    } else {
      setShow(data.show_prices);
      await pingRevalidate("artworks");
    }
    setSaving(false);
  }

  return (
    <div className="mb-6 flex flex-wrap items-center gap-4 border border-primary/10 px-4 py-3">
      <div className="flex-1 min-w-[12rem]">
        <p className="text-sm text-primary">{t("Show artwork prices to visitors")}</p>
        <p className="text-xs text-on-surface-variant">
          {show
            ? t("Prices are visible on artwork and artist pages.")
            : t("Prices are hidden. Visitors see “Price Upon Request”.")}
        </p>
        {error && <p className="text-xs text-error mt-1">{error}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!!show}
        disabled={show === null || saving}
        onClick={toggle}
        className={
          "border px-4 py-2 text-xs uppercase tracking-widest disabled:opacity-40 " +
          (show ? "border-secondary text-secondary" : "border-primary/20 text-on-surface-variant")
        }
      >
        {show === null ? "…" : show ? t("Prices shown") : t("Prices hidden")}
      </button>
    </div>
  );
}
