"use client";

import { useEffect, useState } from "react";
import Link from "@/components/i18n/Link";
import { useLanguage } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";

/**
 * "Turn on notifications" for this phone or browser. Saves the browser's
 * push subscription through /api/push/subscribe (lib/push.ts sends).
 * iPhones only allow notifications inside the installed app, so there it
 * points to /install until the site is opened from the home screen.
 */

type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on" | "busy";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function keyBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

function isIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

async function authHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}

async function save(sub: PushSubscription, lang: string) {
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeader()) },
    body: JSON.stringify({ subscription: sub.toJSON(), lang }),
  });
  if (!res.ok) throw new Error("save failed");
}

export function NotificationToggle({ className = "" }: { className?: string }) {
  const { t, language } = useLanguage();
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next: State;
      if (!PUBLIC_KEY) next = "unsupported";
      else if (isIos() && !isStandalone()) next = "ios-install";
      else if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) next = "unsupported";
      else if (Notification.permission === "denied") next = "denied";
      else {
        next = "off";
        try {
          // Some browsers never settle these; don't leave the box blank.
          const sub = await Promise.race([
            navigator.serviceWorker.getRegistration().then((reg) => reg?.pushManager.getSubscription() ?? null),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
          ]);
          if (sub) {
            next = "on";
            // Keep the saved language and signed-in account up to date.
            save(sub, language).catch(() => {});
          }
        } catch {
          // Unknown state: offer the button; turning on re-checks everything.
        }
      }
      if (!cancelled) setState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [language]);

  async function turnOn() {
    setError(false);
    setState("busy");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUBLIC_KEY!) }));
      await save(sub, language);
      setState("on");
    } catch {
      setError(true);
      setState("off");
    }
  }

  async function turnOff() {
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
    } finally {
      setState("off");
    }
  }

  if (state === "loading") return null;

  const button =
    "min-h-[44px] px-6 font-label-caps text-label-caps uppercase tracking-widest disabled:opacity-50";

  return (
    <div className={`border border-outline-variant p-5 text-left ${className}`}>
      <p className="font-headline-sm text-headline-sm mb-1">{t("Notifications")}</p>
      {state === "unsupported" ? (
        <p className="text-sm text-on-surface-variant">
          {t("This browser can't show notifications. Open nua-arte.com in Chrome (Android) or install the app from Safari (iPhone).")}{" "}
          <Link href="/install" className="text-secondary underline underline-offset-4">
            {t("Install NUA-ARTE")}
          </Link>
        </p>
      ) : state === "ios-install" ? (
        <p className="text-sm text-on-surface-variant">
          {t("On iPhone, notifications work once NUA-ARTE is on your home screen.")}{" "}
          <Link href="/install" className="text-secondary underline underline-offset-4">
            {t("Install NUA-ARTE")}
          </Link>
        </p>
      ) : state === "denied" ? (
        <p className="text-sm text-on-surface-variant">
          {t("Notifications are blocked for this site. Allow them in your phone or browser settings, then come back.")}
        </p>
      ) : (
        <>
          <p className="text-sm text-on-surface-variant mb-4">
            {state === "on"
              ? t("Notifications are on for this device: order updates, new exhibitions and news from NUA-ARTE.")
              : t("Get order updates, new exhibitions and news from NUA-ARTE on this device.")}
          </p>
          {state === "on" ? (
            <button type="button" onClick={turnOff} className={`${button} border border-secondary text-secondary`}>
              {t("Turn off notifications")}
            </button>
          ) : (
            <button type="button" onClick={turnOn} disabled={state === "busy"} className={`${button} bg-secondary text-on-secondary`}>
              {t("Turn on notifications")}
            </button>
          )}
          {error && <p className="text-sm text-error mt-3">{t("Something went wrong. Please try again.")}</p>}
        </>
      )}
    </div>
  );
}
