"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { localizePath, splitLocale } from "@/lib/i18n/config";

/** Email links (sign-up confirmation, password reset, OAuth) return the
 * visitor to the language they were browsing in. */
function inCurrentLanguage(path: string): string {
  return localizePath(path, splitLocale(window.location.pathname).lang);
}

export type AppRole = "admin" | "artist" | "client";

type AuthCtx = {
  user: User | null;
  session: Session | null;
  role: AppRole | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signInWithGoogle: (role?: AppRole) => Promise<{ error?: string }>;
  resetPassword: (email: string) => Promise<{ error?: string }>;
  updatePassword: (password: string) => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
    role: AppRole,
    displayName: string,
    country?: string,
    next?: string,
  ) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  refreshRole: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  const loadRole = async (uid: string | undefined, currentUser?: User | null) => {
    if (!uid) {
      setRole(null);
      return;
    }
    const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", uid);
    // A failed lookup (network blip, token mid-refresh) must not wipe a role
    // we already know: keep it and try again on the next auth event.
    if (error) {
      console.warn("[auth] role lookup failed:", error.message);
      return;
    }
    if (data.length === 0) {
      const targetUser = currentUser ?? user;
      const metaRole = (targetUser?.user_metadata?.role as AppRole) ?? null;
      if (metaRole && (metaRole === "artist" || metaRole === "client")) {
        const { error: rpcErr } = await supabase.rpc("set_my_role", { p_role: metaRole });
        if (!rpcErr) {
          setRole(metaRole);
          return;
        }
      }
      setRole(null);
      return;
    }
    const priority: AppRole[] = ["admin", "artist", "client"];
    const found = priority.find((r) => data.some((d) => d.role === r)) ?? null;
    setRole(found);
  };

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    let currentId: string | undefined;
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      const nextId = s?.user?.id;
      // Token refreshes hand us a new user object for the same person: keep
      // the old one so pages keyed on `user` don't reload, and don't re-check
      // the role.
      if (nextId === currentId && event !== "USER_UPDATED") return;
      currentId = nextId;
      setUser(s?.user ?? null);
      if (!nextId) {
        setRole(null);
        return;
      }
      setLoading(true);
      setTimeout(() => {
        loadRole(nextId, s?.user).finally(() => setLoading(false));
      }, 0);
    });

    supabase.auth.getSession().then(({ data }) => {
      currentId = data.session?.user?.id;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      loadRole(currentId, data.session?.user).finally(() => setLoading(false));
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      session,
      role,
      loading,
      signIn: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        return { error: error?.message };
      },
      signInWithGoogle: async (signupRole?: AppRole) => {
        const redirectUrl = `${window.location.origin}${inCurrentLanguage("/dashboard")}${signupRole ? `?signup_role=${signupRole}` : ""}`;
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: redirectUrl,
            queryParams: signupRole ? { role: signupRole } : undefined,
          },
        });
        return { error: error?.message };
      },
      resetPassword: async (email) => {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}${inCurrentLanguage("/auth")}?mode=update-password`,
        });
        return { error: error?.message };
      },
      updatePassword: async (password) => {
        const { error } = await supabase.auth.updateUser({ password });
        return { error: error?.message };
      },
      signUp: async (email, password, role, displayName, country, next) => {
        const redirect = `${window.location.origin}${inCurrentLanguage(next || "/dashboard")}`;
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirect,
            data: { role, display_name: displayName, country },
          },
        });
        // No session yet means Supabase emailed a confirmation link first.
        return { error: error?.message, needsConfirmation: !error && !data.session };
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
      refreshRole: async () => loadRole(user?.id, user),
    }),
    [user, session, role, loading],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
