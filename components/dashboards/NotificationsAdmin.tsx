"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import { NotificationToggle } from "@/components/layout/NotificationToggle";

async function call(method: "GET" | "POST", body?: unknown) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch("/api/admin/push", {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json().catch(() => ({ error: "Something went wrong. Please try again." }));
}

/**
 * Admin → Notifications: send a message to every phone/browser that turned
 * notifications on. Order updates and admin alerts are sent automatically
 * (lib/push.ts); this is for news, exhibitions and new works.
 */
export function NotificationsAdmin() {
  const { t } = useLanguage();
  const [info, setInfo] = useState<{ configured: boolean; subscribers: number } | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/");
  const [sending, setSending] = useState(false);

  const load = () => call("GET").then((r) => !r.error && setInfo(r));
  useEffect(() => {
    load();
  }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm(t("Send this notification to {n} devices?", { n: info?.subscribers ?? 0 }))) return;
    setSending(true);
    const r = await call("POST", { title, body, url });
    setSending(false);
    if (r.error) return toast.error(t(r.error));
    toast.success(t("Sent to {n} devices.", { n: r.sent }));
    setTitle("");
    setBody("");
    load();
  }

  const input = "w-full border border-outline-variant bg-transparent px-3 py-2 text-sm";

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_320px] max-w-5xl">
      <form onSubmit={send} className="space-y-5">
        <div>
          <h2 className="font-headline-sm text-headline-sm mb-1">{t("Send a notification")}</h2>
          <p className="text-sm text-on-surface-variant">
            {info
              ? info.configured
                ? t("{n} devices have notifications on.", { n: info.subscribers })
                : t("Notifications are not set up yet: the VAPID keys are missing on the server.")
              : t("Loading…")}
          </p>
        </div>
        <label className="block">
          <span className="text-xs uppercase tracking-[0.2em] text-on-surface-variant">{t("Title")}</span>
          <input className={input} value={title} maxLength={80} required onChange={(e) => setTitle(e.target.value)} placeholder={t("New exhibition in Miami")} />
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-[0.2em] text-on-surface-variant">{t("Message")}</span>
          <textarea className={input} rows={3} value={body} maxLength={240} required onChange={(e) => setBody(e.target.value)} />
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-[0.2em] text-on-surface-variant">{t("Opens this page when tapped")}</span>
          <input className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/exhibitions" />
        </label>
        <p className="text-xs text-on-surface-variant">
          {t("The message is sent exactly as written, in every language.")}
        </p>
        <button
          type="submit"
          disabled={sending || !info?.configured || !info.subscribers}
          className="min-h-[44px] px-8 bg-secondary text-on-secondary text-xs uppercase tracking-[0.2em] disabled:opacity-50"
        >
          {sending ? t("Sending…") : t("Send to everyone")}
        </button>
      </form>
      <aside className="space-y-4">
        <NotificationToggle />
        <p className="text-xs text-on-surface-variant">
          {t("Sent automatically: payment confirmed, shipped and delivered to the buyer; new payments and new price requests to admins.")}
        </p>
      </aside>
    </div>
  );
}
