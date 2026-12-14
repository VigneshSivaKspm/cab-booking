import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export const PROJECT = "demo-cab-booking";
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
process.env.GCLOUD_PROJECT = PROJECT;

if (getApps().length === 0) initializeApp({ projectId: PROJECT });
export const adminDb = getFirestore();
export const adminAuth = getAuth();

const FN_BASE = `http://127.0.0.1:5001/${PROJECT}/asia-south1`;
let ipCounter = 0;

export interface FnResult<T = any> {
  ok: boolean;
  status: number;
  result?: T;
  error?: { status: string; message: string; details?: any };
}

/** Invoke an HTTPS callable over the emulator's wire protocol. */
export async function callFn<T = any>(name: string, data: unknown, idToken?: string, ip?: string): Promise<FnResult<T>> {
  const res = await fetch(`${FN_BASE}/${name}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip ?? `10.0.${Math.floor(++ipCounter / 250)}.${(ipCounter % 250) + 1}`,
      ...(idToken ? { authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({ data }),
  });
  const json = (await res.json()) as any;
  return { ok: res.ok, status: res.status, result: json.result, error: json.error };
}

const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1`;

/** Create a staff user in the Auth emulator with role claim + administrators doc. */
export async function createStaff(role: "owner" | "admin" | "viewer", opts: { disabled?: boolean } = {}) {
  const email = `${role}-${Math.random().toString(36).slice(2, 8)}@example.test`;
  const password = "Test-pass-12345!";
  const user = await adminAuth.createUser({ email, password });
  await adminAuth.setCustomUserClaims(user.uid, { role });
  await adminDb.collection("administrators").doc(user.uid).set({ email, role, disabled: opts.disabled ?? false });
  const res = await fetch(`${AUTH}/accounts:signInWithPassword?key=fake`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const body = (await res.json()) as { idToken: string };
  return { uid: user.uid, email, token: body.idToken };
}

export function futureParts(daysAhead = 7) {
  const d = new Date(Date.now() + daysAhead * 86_400_000 + 5.5 * 3600_000);
  return { pickupDate: d.toISOString().slice(0, 10), pickupTime: "09:30" };
}

let mobileSeq = 0;
export const nextMobile = () => `9${String(800000000 + ++mobileSeq * 7919).padStart(9, "0")}`.slice(0, 10);

export function bookingPayload(overrides: Record<string, unknown> = {}) {
  return {
    fullName: "Arun Kumar",
    mobile: nextMobile(),
    pickupCityId: "madurai",
    dropLocation: "Chennai International Airport",
    ...futureParts(),
    vehicleId: "innova-crysta",
    acceptedTerms: true,
    idempotencyKey: `key-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}-xyz`,
    ...overrides,
  };
}

/** Trigger-backed assertions: the emulator cold-boots a worker per function (~10-20s on first use), so allow generous time. */
export async function waitFor<T>(fn: () => Promise<T | undefined | false>, timeoutMs = 45_000): Promise<T> {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - start > timeoutMs) throw new Error("waitFor timed out");
    await new Promise((r) => setTimeout(r, 250));
  }
}

export async function clearFirestore() {
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
}

const ALL_FUNCTIONS = [
  'createBooking','getBookingByToken','requestTrackingOtp','verifyTrackingOtp','submitEnquiry','submitPartnerApplication',
  'adminCreateBooking','adminUpdateBooking','adminAddNote','adminSetQuotation','adminChangeStatus',
  'adminDashboardStats','adminUpdateVehicle','adminUpdateSettings',
];

/** The Functions emulator boots one worker per function on first call (~10s each on slow disks). Warm them sequentially (parallel boots starve the CPU). */
export async function warmUpFunctions() {
  // A worker can occasionally miss the emulator's load timeout on a busy machine; retry rather than hang.
  const withTimeout = <T,>(p: Promise<T>, ms: number) =>
    Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('warm-up timeout')), ms))]);
  for (const n of ALL_FUNCTIONS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await withTimeout(callFn(n, {}), 45_000);
        break;
      } catch {
        /* retry */
      }
    }
  }
}
