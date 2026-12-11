import webpush from "web-push";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isLocale, DEFAULT_LOCALE, type Language } from "@/lib/i18n/config";
import { getT } from "@/lib/i18n/server";

/**
 * Push notifications to phones and browsers that turned them on.
 * Needs VAPID keys (generate once with `npx web-push generate-vapid-keys`):
 *   NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:…)
 * Without them every send is a no-op, so nothing else breaks.
 *
 * Every send is best-effort: a failure is logged and never fails the order,
 * webhook or form that triggered it.
 */

export type PushMessage = {
  /** English source strings; translated per subscriber with the site dictionaries. */
  title: string;
  body: string;
  /** Values for {placeholders} in title/body. Not translated. */
  vars?: Record<string, string | number>;
  /** Internal path to open on tap, e.g. "/account". */
  url?: string;
  /** Same tag replaces an older notification instead of stacking. */
  tag?: string;
};

export type PushTarget = { all: true } | { userIds: string[] } | { admins: true };

type Row = { id: string; endpoint: string; p256dh: string; auth: string; lang: string };

export function pushConfigured() {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export function serviceDb(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function localize(path: string, lang: Language) {
  if (lang === DEFAULT_LOCALE || !path.startsWith("/")) return path;
  return path === "/" ? `/${lang}` : `/${lang}${path}`;
}

/** Sends one message to a group. Returns how many devices it reached. */
export async function sendPush(target: PushTarget, message: PushMessage, db = serviceDb()): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  if (!pushConfigured() || !db) return result;
  try {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:nuarte51@gmail.com",
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!,
    );

    let userIds: string[] | null = null;
    if ("userIds" in target) userIds = target.userIds.filter(Boolean);
    if ("admins" in target) {
      const { data } = await db.from("user_roles").select("user_id").eq("role", "admin");
      userIds = (data ?? []).map((r: { user_id: string }) => r.user_id);
    }
    if (userIds && !userIds.length) return result;

    const rows: Row[] = [];
    for (let from = 0; ; from += 1000) {
      let q = db.from("push_subscriptions").select("id, endpoint, p256dh, auth, lang").range(from, from + 999);
      if (userIds) q = q.in("user_id", userIds);
      const { data, error } = await q;
      if (error) throw error;
      rows.push(...((data ?? []) as Row[]));
      if (!data || data.length < 1000) break;
    }

    const translators = new Map<Language, Awaited<ReturnType<typeof getT>>>();
    const gone: string[] = [];
    // Small batches keep a big broadcast inside the function's limits.
    for (let i = 0; i < rows.length; i += 50) {
      await Promise.all(
        rows.slice(i, i + 50).map(async (row) => {
          const lang: Language = isLocale(row.lang) ? row.lang : DEFAULT_LOCALE;
          if (!translators.has(lang)) translators.set(lang, await getT(lang));
          const t = translators.get(lang)!;
          const payload = JSON.stringify({
            title: t(message.title, message.vars),
            body: t(message.body, message.vars),
            url: localize(message.url || "/", lang),
            tag: message.tag,
          });
          try {
            await webpush.sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, payload, { TTL: 60 * 60 * 24 * 3 });
            result.sent++;
          } catch (err) {
            const code = (err as { statusCode?: number }).statusCode;
            // 404/410: the visitor turned notifications off or uninstalled.
            if (code === 404 || code === 410) gone.push(row.id);
            else console.error("[push] send failed:", code, (err as Error).message);
            result.failed++;
          }
        }),
      );
    }
    if (gone.length) await db.from("push_subscriptions").delete().in("id", gone);
  } catch (err) {
    console.error("[push] failed:", err);
  }
  return result;
}
