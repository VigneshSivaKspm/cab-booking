import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { MultiFactorResolver, User } from "firebase/auth";
import { Permission, roleCan, StaffRole, STAFF_ROLES } from "@shared";
import { firebaseConfigured } from "@/config/env";
import { getAuthInstance } from "@/lib/firebase";

/** Sign admins out after this much inactivity (client-side convenience; real authorisation is server-side). */
const IDLE_MS = 30 * 60 * 1000;

export type SignInResult = { status: "ok" } | { status: "mfa"; resolver: MultiFactorResolver } | { status: "error"; message: string };

interface AuthCtx {
  ready: boolean;
  user: User | null;
  role: StaffRole | null;
  can: (p: Permission) => boolean;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  completeMfa: (resolver: MultiFactorResolver, code: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!firebaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<StaffRole | null>(null);
  const idleTimer = useRef<number | undefined>(undefined);

  const readRole = useCallback(async (u: User | null, force = false) => {
    if (!u) return setRole(null);
    const tok = await u.getIdTokenResult(force);
    const r = tok.claims.role;
    setRole(typeof r === "string" && (STAFF_ROLES as readonly string[]).includes(r) ? (r as StaffRole) : null);
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) return;
    let unsub: (() => void) | undefined;
    (async () => {
      const auth = await getAuthInstance();
      const { onAuthStateChanged } = await import("firebase/auth");
      unsub = onAuthStateChanged(auth, async (u) => {
        setUser(u);
        await readRole(u);
        setReady(true);
      });
    })().catch(() => setReady(true));
    return () => unsub?.();
  }, [readRole]);

  const signOut = useCallback(async () => {
    const [auth, { signOut: so }] = await Promise.all([getAuthInstance(), import("firebase/auth")]);
    await so(auth);
  }, []);

  // Inactivity sign-out
  useEffect(() => {
    if (!user) return;
    const reset = () => {
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => void signOut(), IDLE_MS);
    };
    const events = ["pointerdown", "keydown", "scroll", "visibilitychange"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      events.forEach((e) => window.removeEventListener(e, reset));
      window.clearTimeout(idleTimer.current);
    };
  }, [user, signOut]);

  const finish = useCallback(
    async (u: User): Promise<SignInResult> => {
      const tok = await u.getIdTokenResult(true);
      const r = tok.claims.role;
      if (typeof r !== "string" || !(STAFF_ROLES as readonly string[]).includes(r)) {
        await signOut();
        return { status: "error", message: "This account does not have administrator access." };
      }
      setRole(r as StaffRole);
      return { status: "ok" };
    },
    [signOut],
  );

  const signIn = useCallback<AuthCtx["signIn"]>(
    async (email, password) => {
      try {
        const [auth, fa] = await Promise.all([getAuthInstance(), import("firebase/auth")]);
        const cred = await fa.signInWithEmailAndPassword(auth, email, password);
        return await finish(cred.user);
      } catch (err) {
        const code = (err as { code?: string }).code ?? "";
        if (code === "auth/multi-factor-auth-required") {
          const fa = await import("firebase/auth");
          return { status: "mfa", resolver: fa.getMultiFactorResolver(await getAuthInstance(), err as never) };
        }
        if (code === "auth/too-many-requests") return { status: "error", message: "Too many attempts. Please wait a few minutes or reset your password." };
        if (code === "auth/network-request-failed") return { status: "error", message: "Network error. Check your connection and try again." };
        // Never reveal whether the email exists
        return { status: "error", message: "Incorrect email or password." };
      }
    },
    [finish],
  );

  const completeMfa = useCallback<AuthCtx["completeMfa"]>(
    async (resolver, code) => {
      try {
        const fa = await import("firebase/auth");
        const hint = resolver.hints.find((h) => h.factorId === fa.TotpMultiFactorGenerator.FACTOR_ID);
        if (!hint) return { status: "error", message: "Unsupported second factor." };
        const assertion = fa.TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code);
        const cred = await resolver.resolveSignIn(assertion);
        return await finish(cred.user);
      } catch {
        return { status: "error", message: "That code is incorrect or has expired." };
      }
    },
    [finish],
  );

  const resetPassword = useCallback(async (email: string) => {
    const [auth, fa] = await Promise.all([getAuthInstance(), import("firebase/auth")]);
    try {
      await fa.sendPasswordResetEmail(auth, email);
    } catch {
      /* swallow: the UI always shows the same neutral message (no account enumeration) */
    }
  }, []);

  const value = useMemo<AuthCtx>(() => ({ ready, user, role, can: (p) => roleCan(role, p), signIn, completeMfa, signOut, resetPassword }), [ready, user, role, signIn, completeMfa, signOut, resetPassword]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdminAuth(): AuthCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdminAuth must be used inside <AdminAuthProvider>");
  return v;
}
