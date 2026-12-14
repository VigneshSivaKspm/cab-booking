import { FormEvent, useState } from "react";
import { Navigate, useLocation } from "react-router";
import type { MultiFactorResolver } from "firebase/auth";
import { Car, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { Field } from "@/components/ui/Field";
import { firebaseConfigured } from "@/config/env";
import { useSeo } from "@/lib/seo";
import { useAdminAuth } from "../auth";

export default function Login() {
  const { ready, user, role, signIn, completeMfa, resetPassword } = useAdminAuth();
  const loc = useLocation();
  useSeo({ title: "Admin sign in", description: "Administrator sign in", path: "/admin/login", noindex: true });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [resolver, setResolver] = useState<MultiFactorResolver | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [mode, setMode] = useState<"signin" | "reset">("signin");

  if (ready && user && role) return <Navigate to={(loc.state as { from?: string } | null)?.from ?? "/admin"} replace />;

  async function onSignIn(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = resolver ? await completeMfa(resolver, code.trim()) : await signIn(email.trim(), password);
    setBusy(false);
    if (res.status === "mfa") setResolver(res.resolver);
    else if (res.status === "error") setError(res.message);
  }

  async function onReset(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await resetPassword(email.trim());
    setBusy(false);
    setResetSent(true);
  }

  return (
    <main className="on-dark grid min-h-dvh place-items-center bg-navy px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3 text-white">
          <span className="grid size-11 place-items-center rounded-xl bg-white/10 text-gold">
            <Car aria-hidden="true" className="size-6" />
          </span>
          <span className="font-display text-xl font-extrabold">Admin Console</span>
        </div>
        <div className="rounded-3xl bg-white p-6 shadow-form sm:p-8">
          {!firebaseConfigured && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Firebase is not configured for this build, so sign-in is unavailable.</p>}
          {mode === "signin" ? (
            <form onSubmit={onSignIn} noValidate className="space-y-4">
              <h1 className="flex items-center gap-2 text-2xl font-extrabold">
                <LockKeyhole aria-hidden="true" className="size-6 text-blue" /> {resolver ? "Two-step verification" : "Sign in"}
              </h1>
              {!resolver ? (
                <>
                  <Field label="Email address" required>
                    {({ id }) => <input id={id} className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />}
                  </Field>
                  <Field label="Password" required>
                    {({ id }) => <input id={id} className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />}
                  </Field>
                </>
              ) : (
                <Field label="6-digit code from your authenticator app" required>
                  {({ id }) => <input id={id} className="input text-center font-mono text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />}
                </Field>
              )}
              {error && (
                <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-900">
                  {error}
                </p>
              )}
              <button className="btn btn-dark btn-lg w-full" disabled={busy || !firebaseConfigured}>
                {busy ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <ShieldCheck aria-hidden="true" className="size-5" />} {resolver ? "Verify" : "Sign in"}
              </button>
              {!resolver && (
                <button type="button" className="w-full text-center text-sm font-semibold text-blue hover:underline" onClick={() => setMode("reset")}>
                  Forgot your password?
                </button>
              )}
            </form>
          ) : (
            <form onSubmit={onReset} noValidate className="space-y-4">
              <h1 className="text-2xl font-extrabold">Reset password</h1>
              {resetSent ? (
                <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                  If an administrator account exists for that email, a password-reset link has been sent.
                </p>
              ) : (
                <>
                  <Field label="Email address" required>
                    {({ id }) => <input id={id} className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />}
                  </Field>
                  <button className="btn btn-dark btn-lg w-full" disabled={busy || !email.includes("@")}>
                    {busy && <Loader2 aria-hidden="true" className="size-5 animate-spin" />} Send reset link
                  </button>
                </>
              )}
              <button type="button" className="w-full text-center text-sm font-semibold text-blue hover:underline" onClick={() => { setMode("signin"); setResetSent(false); }}>
                Back to sign in
              </button>
            </form>
          )}
        </div>
        <p className="mt-5 text-center text-xs text-white/60">Authorised personnel only. Activity is logged. Sessions end when the browser closes or after 30 minutes of inactivity.</p>
      </div>
    </main>
  );
}
