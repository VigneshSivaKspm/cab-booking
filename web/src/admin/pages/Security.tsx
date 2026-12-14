import { FormEvent, useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import type { TotpSecret } from "firebase/auth";
import { Field } from "@/components/ui/Field";
import { getAuthInstance } from "@/lib/firebase";
import { useAdminAuth } from "../auth";

/**
 * Optional TOTP multi-factor enrolment (Google Authenticator, Authy, 1Password…).
 * Requires Identity Platform + TOTP MFA to be enabled for the Firebase project
 * (see README → "Optional administrator MFA").
 */
export default function Security() {
  const { user, role } = useAdminAuth();
  const [enrolled, setEnrolled] = useState<{ uid: string; displayName?: string | null }[]>([]);
  const [secret, setSecret] = useState<TotpSecret | null>(null);
  const [uri, setUri] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function refresh() {
    if (!user) return;
    const { multiFactor } = await import("firebase/auth");
    setEnrolled(multiFactor(user).enrolledFactors.map((f) => ({ uid: f.uid, displayName: f.displayName })));
  }
  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function begin() {
    if (!user) return;
    setBusy(true);
    setMsg(null);
    try {
      const fa = await import("firebase/auth");
      const session = await fa.multiFactor(user).getSession();
      const s = await fa.TotpMultiFactorGenerator.generateSecret(session);
      setSecret(s);
      setUri(s.generateQrCodeUrl(user.email ?? "admin", "Cab Booking Admin"));
    } catch (e) {
      const c = (e as { code?: string }).code;
      setMsg({ ok: false, text: c === "auth/requires-recent-login" ? "For security, sign out and sign in again, then retry." : "Could not start enrolment. TOTP MFA may not be enabled for this Firebase project yet." });
    } finally {
      setBusy(false);
    }
  }

  async function confirm(e: FormEvent) {
    e.preventDefault();
    if (!user || !secret) return;
    setBusy(true);
    try {
      const fa = await import("firebase/auth");
      await fa.multiFactor(user).enroll(fa.TotpMultiFactorGenerator.assertionForEnrollment(secret, code.trim()), "Authenticator app");
      setSecret(null);
      setCode("");
      setMsg({ ok: true, text: "Two-step verification is now enabled for your account." });
      await refresh();
    } catch {
      setMsg({ ok: false, text: "That code did not match. Check your authenticator app and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function remove(uid: string) {
    if (!user) return;
    setBusy(true);
    try {
      const fa = await import("firebase/auth");
      const info = fa.multiFactor(user).enrolledFactors.find((f) => f.uid === uid);
      if (info) await fa.multiFactor(user).unenroll(info);
      await refresh();
      setMsg({ ok: true, text: "Two-step verification removed." });
    } catch {
      setMsg({ ok: false, text: "Could not remove it — sign in again and retry." });
    } finally {
      setBusy(false);
    }
  }

  async function changePassword() {
    if (!user?.email) return;
    const [auth, fa] = await Promise.all([getAuthInstance(), import("firebase/auth")]);
    await fa.sendPasswordResetEmail(auth, user.email);
    setMsg({ ok: true, text: `A password-reset link was sent to ${user.email}.` });
  }

  return (
    <div className="max-w-2xl space-y-5">
      <h1 className="text-2xl font-extrabold">Account security</h1>
      <section className="card p-5">
        <p className="text-sm text-muted">Signed in as</p>
        <p className="font-bold text-navy">
          {user?.email} <span className="rounded-full bg-blue-tint px-2 py-0.5 text-xs font-bold text-blue-dark">{role}</span>
        </p>
        <button className="btn btn-outline mt-4" onClick={() => void changePassword()}>
          <KeyRound aria-hidden="true" className="size-4" /> Email me a password-reset link
        </button>
      </section>

      <section className="card p-5" aria-labelledby="mfa-h">
        <h2 id="mfa-h" className="flex items-center gap-2 text-lg font-extrabold">
          <ShieldCheck aria-hidden="true" className="size-5 text-blue" /> Two-step verification (optional)
        </h2>
        <p className="mt-1 text-sm text-muted">Adds a 6-digit code from an authenticator app to every sign-in. Strongly recommended for the owner account.</p>
        {enrolled.map((f) => (
          <div key={f.uid} className="mt-4 flex items-center justify-between rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
            <span className="flex items-center gap-2 font-semibold">
              <CheckCircle2 aria-hidden="true" className="size-4" /> {f.displayName ?? "Authenticator app"} enabled
            </span>
            <button className="btn btn-ghost min-h-9 px-3" onClick={() => void remove(f.uid)} disabled={busy}>
              <Trash2 aria-hidden="true" className="size-4" /> Remove
            </button>
          </div>
        ))}
        {enrolled.length === 0 && !secret && (
          <button className="btn btn-dark mt-4" onClick={() => void begin()} disabled={busy}>
            {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />} Set up authenticator app
          </button>
        )}
        {secret && (
          <form onSubmit={confirm} className="mt-4 space-y-3">
            <p className="text-sm">
              1. In your authenticator app choose <strong>Add account → Enter a setup key</strong>.
              <br />
              2. Account name: your email. Key (time-based):
            </p>
            <p className="break-all rounded-xl bg-surface p-3 font-mono text-sm font-bold tracking-wider">{secret.secretKey}</p>
            <p className="text-xs text-muted">
              Or open this link on a device that has an authenticator app: <a className="break-all text-blue underline" href={uri}>{uri.slice(0, 40)}…</a>
            </p>
            <Field label="3. Enter the 6-digit code shown in the app" required>
              {({ id }) => <input id={id} className="input max-w-xs text-center font-mono text-xl tracking-[0.4em]" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />}
            </Field>
            <button className="btn btn-dark" disabled={busy || code.length !== 6}>
              {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />} Enable two-step verification
            </button>
          </form>
        )}
      </section>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`rounded-xl border p-3 text-sm font-semibold ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
