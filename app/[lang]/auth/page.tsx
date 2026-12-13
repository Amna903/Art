"use client";

import { Input, Select } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth, type AppRole } from "@/lib/auth";
import { useLanguage, useRouter } from "@/lib/i18n";
import { supabase } from "@/lib/supabase/client";
import { AFRICAN_COUNTRIES } from "@/lib/data/africa";
import Link from "@/components/i18n/Link";
import { richText } from "@/lib/i18n/rich";

type AuthMode = "signin" | "signup" | "reset" | "update-password";

/** Where to go after signing in: ?next= when it is a path on this site. */
function nextPath(): string {
  if (typeof window === "undefined") return "/dashboard";
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/dashboard";
}

export default function AuthPage() {
  const { user, loading, signIn, signInWithGoogle, resetPassword, updatePassword, signUp } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState("");
  const [role, setRole] = useState<AppRole>("client");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && mode !== "update-password") {
      router.push(nextPath());
    }
  }, [loading, user, router, mode]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const searchParams = new URLSearchParams(window.location.search);
      const hash = window.location.hash;
      if (searchParams.get("mode") === "update-password" || hash.includes("type=recovery")) {
        setMode("update-password");
      }
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("update-password");
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (mode === "update-password") {
      if (password !== confirmPassword) {
        setError(t("Passwords do not match."));
        return;
      }
      if (password.length < 6) {
        setError(t("Password must be at least 6 characters long."));
        return;
      }
      setBusy(true);
      const res = await updatePassword(password);
      setBusy(false);
      if (res.error) {
        setError(res.error);
      } else {
        toast(t("Password updated successfully!"));
        setSuccessMsg(t("Your password has been reset successfully. Redirecting to your dashboard..."));
        setTimeout(() => router.push("/dashboard"), 1500);
      }
      return;
    }

    setBusy(true);
    const res =
      mode === "signin"
        ? await signIn(email, password)
        : mode === "signup"
          ? await signUp(email, password, role, displayName || email.split("@")[0], country, nextPath())
          : await resetPassword(email);
    setBusy(false);

    if (res.error) {
      setError(res.error);
    } else if (mode === "reset") {
      setSuccessMsg(t("We sent a password reset link to your email inbox. Please check your email to proceed."));
      toast(t("Password reset link sent to your email"));
    } else if ("needsConfirmation" in res && res.needsConfirmation) {
      setMode("signin");
      setSuccessMsg(t("Account created. We sent a confirmation link to {email}. Open it to activate your account, then sign in.", { email }));
    } else {
      router.push(nextPath());
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccessMsg(null);
    if (mode === "signup" && !agreed) {
      setError(t("Please accept the Terms of Service and Privacy Policy to create an account."));
      return;
    }
    setBusy(true);
    const res = await signInWithGoogle(mode === "signup" ? role : undefined);
    setBusy(false);
    if (res.error) setError(res.error);
  };

  return (
    <main className="min-h-screen px-gutter-page pt-28 pb-16 md:pt-32 max-w-container-max mx-auto">
      <div className="max-w-md mx-auto">
        <span className="font-label-caps text-label-caps text-secondary uppercase block mb-3">
          {mode === "signin"
            ? t("Welcome back")
            : mode === "signup"
            ? t("Join the circle")
            : mode === "reset"
            ? t("Account recovery")
            : t("Set new password")}
        </span>
        <h1 className="font-display-lg text-display-lg text-primary mb-8">
          {mode === "signin"
            ? t("Sign in")
            : mode === "signup"
            ? t("Create an account")
            : mode === "reset"
            ? t("Reset password")
            : t("Update password")}
        </h1>

        {mode === "signup" && (
          <div className="mb-6">
            <span className="block font-label-caps text-label-caps text-on-surface-variant uppercase mb-3">
              {t("I am a…")}
            </span>
            <div className="grid grid-cols-2 gap-3">
              {(["client", "artist"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={
                    "p-4 border text-left transition-all " +
                    (role === r
                      ? "border-secondary bg-secondary/10 text-primary font-semibold"
                      : "border-primary/15 text-on-surface-variant hover:border-primary/40")
                  }
                >
                  <div className="font-headline-sm text-headline-sm text-primary">{r === "client" ? t("Buyer") : t("Artist")}</div>
                  <div className="text-xs mt-1 opacity-80">
                    {r === "client"
                      ? t("Discover, save and acquire artworks.")
                      : t("Publish your portfolio and sell originals.")}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {(mode === "signin" || mode === "signup") && (
          <div className="mb-6">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-3 border border-primary/20 bg-surface py-3 px-4 font-navigation text-navigation uppercase tracking-widest hover:border-secondary hover:bg-secondary/5 disabled:opacity-50 transition-all shadow-sm"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
 />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
 />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
 />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
 />
              </svg>
              <span>{mode === "signin" ? t("Sign in with Google") : t("Sign up with Google")}</span>
            </button>

            <div className="relative my-6 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-primary/15" />
              </div>
              <span className="relative bg-background px-3 font-label-caps text-tiny uppercase tracking-widest text-on-surface-variant/60">
                {t("Or continue with email")}
              </span>
            </div>
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          {mode === "signup" && <Field label={t("Display name")} value={displayName} onChange={setDisplayName} />}
          {mode === "signup" && role === "artist" && (
            <label className="block">
              <span className="block font-label-caps text-label-caps text-on-surface-variant uppercase mb-2">{t("Registered country")}</span>
              <Select required value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="">{t("Select your country")}</option>
                {AFRICAN_COUNTRIES.map((item) => <option key={item.slug} value={item.name}>{item.name}</option>)}
              </Select>
              <span className="mt-1 block text-xs text-on-surface-variant">{t("Your submitted artworks must be associated with this country.")}</span>
            </label>
          )}
          
          {mode !== "update-password" && (
            <Field label={t("Email")} type="email" value={email} onChange={setEmail} required />
          )}

          {mode !== "reset" && (
            <Field
              label={mode === "update-password" ? t("New Password") : t("Password")}
              type="password"
              value={password}
              onChange={setPassword}
              required
 />
          )}

          {mode === "update-password" && (
            <Field
              label={t("Confirm New Password")}
              type="password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              required
 />
          )}

          {mode === "signup" && (
            <label className="flex items-start gap-2 text-sm text-on-surface-variant cursor-pointer">
              <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 shrink-0" />
              <span>
                {richText(t("I am 18 or older and agree to the {terms} and {privacy}."), {
                  terms: <Link href="/terms" className="underline hover:text-secondary">{t("Terms of Service")}</Link>,
                  privacy: <Link href="/privacy" className="underline hover:text-secondary">{t("Privacy Policy")}</Link>,
                })}
              </span>
            </label>
          )}

          {error && <div className="text-sm text-secondary p-3 border border-secondary/30 bg-secondary/10 rounded">{error}</div>}
          {successMsg && <div className="text-sm text-tertiary p-3 border border-tertiary/30 bg-tertiary/10 rounded leading-relaxed">{successMsg}</div>}

          <button
            disabled={busy}
            className={buttonClass({full: true})}
          >
            {busy
              ? t("Processing…")
              : mode === "signin"
              ? t("Sign in")
              : mode === "signup"
              ? t("Create account")
              : mode === "reset"
              ? t("Send reset link")
              : t("Update Password")}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-start gap-3 text-sm text-on-surface-variant">
          {mode === "signin" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode("reset");
                  setError(null);
                  setSuccessMsg(null);
                }}
                className="hover:text-secondary transition-colors underline-offset-4 hover:underline"
              >
                {t("Forgot password?")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setSuccessMsg(null);
                }}
                className="hover:text-secondary transition-colors underline-offset-4 hover:underline font-medium"
              >
                {t("Don't have an account? Sign up")}
              </button>
            </>
          )}

          {mode === "signup" && (
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setSuccessMsg(null);
              }}
              className="hover:text-secondary transition-colors underline-offset-4 hover:underline font-medium"
            >
              {t("Already have an account? Sign in")}
            </button>
          )}

          {(mode === "reset" || mode === "update-password") && (
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setSuccessMsg(null);
              }}
              className="hover:text-secondary transition-colors underline-offset-4 hover:underline font-medium"
            >
              {t("← Back to sign in")}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="block font-label-caps text-label-caps text-on-surface-variant uppercase mb-2">{label}</span>
      <Input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="focus:border-secondary outline-none text-base transition-colors"
 />
    </label>
  );
}
