"use client";

import { useEffect, useState } from "react";
import Link from "@/components/i18n/Link";
import { useLanguage } from "@/lib/i18n";
import { OPT_OUT_KEY } from "@/lib/analytics";

const KEY = "nua_cookie_notice";

/**
 * Cookie notice (correction plan P0.1). The site only uses essential and
 * functional storage (sign-in, theme, language, guest saved works) plus
 * anonymous first-party analytics (lib/analytics.ts: a random id, no third
 * parties, no IP stored), which visitors can decline here. If advertising or
 * marketing pixels are added, switch to an accept/reject banner that loads
 * them only after consent.
 */
export function CookieNotice() {
  const { t } = useLanguage();
  const [show, setShow] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(KEY) === "1";
    } catch {}
    // Shown after mount so server and client HTML match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!seen) setShow(true);
  }, []);

  if (!show) return null;

  const dismiss = (declineAnalytics = false) => {
    try {
      localStorage.setItem(KEY, "1");
      if (declineAnalytics) {
        localStorage.setItem(OPT_OUT_KEY, "1");
        localStorage.removeItem("nua_vid");
      }
    } catch {}
    setShow(false);
  };

  return (
    <div
      role="region"
      aria-label={t("Cookie notice")}
      className="fixed bottom-0 inset-x-0 z-40 border-t border-outline/20 bg-background/95 backdrop-blur"
    >
      <div className="max-w-container-max mx-auto px-gutter-page py-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between text-sm">
        <p className="text-on-surface-variant">
          {t("We use essential browser storage to keep you signed in and remember your preferences, and anonymous visit statistics to improve the gallery. We don't use advertising cookies or share data with third parties.")}{" "}
          <Link href="/cookies" className="underline hover:text-secondary">{t("Cookie Policy")}</Link>
        </p>
        <div className="shrink-0 flex items-center gap-4 self-start sm:self-auto">
        <button type="button" onClick={() => dismiss(true)} className="text-xs underline text-on-surface-variant hover:text-secondary">
          {t("Decline statistics")}
        </button>
        <button
          type="button"
          onClick={() => dismiss()}
          className="border border-primary/30 px-5 py-2 font-navigation text-navigation uppercase tracking-widest hover:border-secondary hover:text-secondary"
        >
          {t("OK")}
        </button>
        </div>
      </div>
    </div>
  );
}
