"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";
import Link from "@/components/i18n/Link";
import { useLanguage } from "@/lib/i18n";
import { NotificationToggle } from "@/components/layout/NotificationToggle";

/**
 * The "install the app" page: nua-arte.com/install.
 * Works out which device and browser the visitor is on and shows the one
 * way to install that works there:
 *   - Android / desktop Chrome or Edge: a one-tap Install button
 *     (the browser's beforeinstallprompt event).
 *   - iPhone / iPad Safari: Share → Add to Home Screen steps (Apple gives
 *     websites no install button).
 *   - In-app browsers (Instagram, Facebook, TikTok…): can't install, so ask
 *     the visitor to open the page in Safari / Chrome first.
 *   - Desktop: a QR code to open this page on a phone.
 *   - Already installed: say so and link to the home page.
 */

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Platform =
  | "installed"
  | "ios-safari"
  | "ios-other"
  | "android"
  | "in-app"
  | "desktop";

function detect(): Platform {
  const ua = navigator.userAgent;
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  if (/Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Snapchat|LinkedInApp|Twitter|Line\/|WhatsApp/i.test(ua)) return "in-app";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) ? "ios-other" : "ios-safari";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-4 items-start py-4 border-b border-outline-variant">
      <span className="shrink-0 w-8 h-8 rounded-full bg-secondary text-on-secondary flex items-center justify-center text-sm">
        {n}
      </span>
      <span className="pt-1">{children}</span>
    </li>
  );
}

const noSubscribe = () => () => {};

// Drawn inline: the self-hosted Material Symbols font only carries the icons
// the rest of the site uses.
const ICONS: Record<string, React.ReactNode> = {
  ios_share: (
    <>
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M7 10H5v11h14V10h-2" />
    </>
  ),
  add_box: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  more_vert: (
    <>
      <circle cx="12" cy="5" r="1.3" fill="currentColor" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
      <circle cx="12" cy="19" r="1.3" fill="currentColor" />
    </>
  ),
  more_horiz: (
    <>
      <circle cx="5" cy="12" r="1.3" fill="currentColor" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
      <circle cx="19" cy="12" r="1.3" fill="currentColor" />
    </>
  ),
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-block align-text-bottom mx-1 text-secondary"
      aria-hidden
    >
      {ICONS[name]}
    </svg>
  );
}

export default function InstallPage() {
  const { t } = useLanguage();
  // Read once in the browser; null while server-rendering.
  const platform = useSyncExternalStore<Platform | null>(noSubscribe, detect, () => null);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (platform !== "desktop") return;
    QRCode.toDataURL(`${location.origin}/install`, { width: 400, margin: 1, color: { dark: "#1f1f1f" } })
      .then(setQr)
      .catch(() => {});
  }, [platform]);

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") setInstalled(true);
    setPrompt(null);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${location.origin}/install`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked; the URL is shown on the page anyway.
    }
  }

  const installButton = (
    <button
      type="button"
      onClick={install}
      className="w-full sm:w-auto min-h-[48px] px-10 bg-secondary text-on-secondary font-label-caps text-label-caps uppercase tracking-widest"
    >
      {t("Install NUA-ARTE")}
    </button>
  );

  return (
    <div className="max-w-xl mx-auto px-gutter-page py-16 md:py-24 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/pwa/icon-192.png"
        alt=""
        width={112}
        height={112}
        className="mx-auto mb-8 rounded-[24px] shadow-md"
      />
      <span className="font-label-caps text-label-caps text-secondary uppercase block mb-4">
        {t("The NUA-ARTE app")}
      </span>
      <h1 className="font-display-lg text-display-lg mb-6">{t("Install NUA-ARTE on your phone")}</h1>
      <p className="text-on-surface-variant mb-12">
        {t("Add NUA-ARTE to your home screen and open it with one tap, like any other app. No app store, no download, nothing to update.")}
      </p>

      <div className="text-left">
        {platform === null && <div className="h-40" aria-hidden />}

        {(platform === "installed" || installed) && (
          <div className="text-center">
            <p className="font-headline-sm text-headline-sm mb-6">{t("NUA-ARTE is installed.")}</p>
            <p className="text-on-surface-variant mb-8">
              {t("Open it any time from the NUA-ARTE icon on your home screen.")}
            </p>
            <NotificationToggle className="mb-8" />
            <Link href="/" className="text-secondary underline underline-offset-4">
              {t("Continue to NUA-ARTE")}
            </Link>
          </div>
        )}

        {!installed && platform === "android" && (
          <div>
            {prompt ? (
              <div className="text-center">{installButton}</div>
            ) : (
              <>
                <p className="font-headline-sm text-headline-sm mb-2">{t("Install on Android")}</p>
                <ol>
                  <Step n={1}>
                    {t("Tap the menu button")} <Icon name="more_vert" /> {t("in the top corner of your browser.")}
                  </Step>
                  <Step n={2}>
                    {t("Tap “Install app” or “Add to Home screen”.")}
                  </Step>
                  <Step n={3}>{t("Tap “Install” to confirm. The NUA-ARTE icon appears on your home screen.")}</Step>
                </ol>
              </>
            )}
          </div>
        )}

        {!installed && platform === "ios-safari" && (
          <div>
            <p className="font-headline-sm text-headline-sm mb-2">{t("Install on iPhone or iPad")}</p>
            <ol>
              <Step n={1}>
                {t("Tap the Share button")} <Icon name="ios_share" /> {t("at the bottom of Safari (at the top on iPad).")}
              </Step>
              <Step n={2}>
                {t("Scroll down and tap “Add to Home Screen”")} <Icon name="add_box" />
              </Step>
              <Step n={3}>{t("Tap “Add”. The NUA-ARTE icon appears on your home screen.")}</Step>
            </ol>
          </div>
        )}

        {!installed && platform === "ios-other" && (
          <div>
            <p className="font-headline-sm text-headline-sm mb-2">{t("Install on iPhone or iPad")}</p>
            <p className="text-on-surface-variant mb-4">
              {t("For the best result, open this page in Safari. You can also try from this browser:")}
            </p>
            <ol>
              <Step n={1}>
                {t("Tap the Share button")} <Icon name="ios_share" /> {t("in your browser's toolbar or menu.")}
              </Step>
              <Step n={2}>
                {t("Tap “Add to Home Screen”")} <Icon name="add_box" />
              </Step>
              <Step n={3}>{t("Tap “Add”. The NUA-ARTE icon appears on your home screen.")}</Step>
            </ol>
            <CopyLink t={t} copied={copied} onCopy={copyLink} />
          </div>
        )}

        {!installed && platform === "in-app" && (
          <div>
            <p className="font-headline-sm text-headline-sm mb-2">{t("Open this page in your browser first")}</p>
            <p className="text-on-surface-variant mb-4">
              {t("Apps like Instagram and Facebook open links in their own browser, which can't install apps.")}
            </p>
            <ol>
              <Step n={1}>
                {t("Tap the menu")} <Icon name="more_horiz" /> {t("in the corner of this screen.")}
              </Step>
              <Step n={2}>{t("Choose “Open in browser” (or “Open in Safari” / “Open in Chrome”).")}</Step>
              <Step n={3}>{t("Follow the install steps that appear there.")}</Step>
            </ol>
            <CopyLink t={t} copied={copied} onCopy={copyLink} />
          </div>
        )}

        {!installed && platform === "desktop" && (
          <div className="text-center">
            <p className="font-headline-sm text-headline-sm mb-2">{t("Scan with your phone")}</p>
            <p className="text-on-surface-variant mb-6">
              {t("Point your phone's camera at this code to open the install page there.")}
            </p>
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={t("QR code for the install page")} width={200} height={200} className="mx-auto mb-8 bg-white p-2" />
            )}
            {prompt && (
              <>
                <p className="text-on-surface-variant mb-4">{t("Or install it on this computer:")}</p>
                {installButton}
              </>
            )}
          </div>
        )}
      </div>

      <p className="mt-16 text-sm text-on-surface-variant">
        {t("Prefer the browser?")}{" "}
        <Link href="/" className="text-secondary underline underline-offset-4">
          {t("Visit nua-arte.com")}
        </Link>
      </p>
    </div>
  );
}

function CopyLink({ t, copied, onCopy }: { t: (s: string) => string; copied: boolean; onCopy: () => void }) {
  return (
    <button
      type="button"
      onClick={onCopy}
      className="mt-6 w-full min-h-[48px] border border-secondary text-secondary font-label-caps text-label-caps uppercase tracking-widest"
    >
      {copied ? t("Link copied") : t("Copy link")}
    </button>
  );
}
