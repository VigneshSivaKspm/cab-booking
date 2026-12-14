import type {
  CreateBookingResult,
  DashboardStats,
  PublicBookingView,
  VehicleSettingsInput,
  PublicSettings,
} from "@shared";
import { getFns } from "./firebase";

export interface ApiIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly kind: "validation" | "city" | "network" | "rate_limited" | "duplicate" | "denied" | "not_configured" | "unknown",
    public readonly issues: ApiIssue[] = [],
    public readonly code?: string,
    public readonly reference?: string,
  ) {
    super(message);
  }
}

const NETWORK_MESSAGE = "We couldn't reach our servers. Please check your internet connection and try again — your details are saved.";
const GENERIC_MESSAGE = "Something went wrong on our side. Please try again in a moment — your details are saved.";

function normalise(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  const e = err as { code?: string; message?: string; details?: { code?: string; issues?: ApiIssue[]; reference?: string } };
  if (e?.message === "FIREBASE_NOT_CONFIGURED") {
    return new ApiError("The booking service is not configured yet. Please contact us directly.", "not_configured");
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) return new ApiError(NETWORK_MESSAGE, "network");
  const code = (e?.code ?? "").replace("functions/", "");
  const details = e?.details;
  switch (code) {
    case "invalid-argument":
      return new ApiError(e.message ?? GENERIC_MESSAGE, details?.code === "UNAUTHORIZED_PICKUP_CITY" ? "city" : "validation", details?.issues ?? [], details?.code);
    case "already-exists":
      return new ApiError(e.message ?? GENERIC_MESSAGE, "duplicate", [], details?.code, details?.reference);
    case "resource-exhausted":
      return new ApiError(e.message ?? "Too many attempts. Please wait a few minutes.", "rate_limited");
    case "permission-denied":
    case "unauthenticated":
      return new ApiError(e.message ?? "You do not have access.", "denied", [], details?.code);
    case "failed-precondition":
    case "not-found":
      return new ApiError(e.message ?? GENERIC_MESSAGE, "validation", [], details?.code);
    case "unavailable":
    case "deadline-exceeded":
    case "cancelled":
      return new ApiError(NETWORK_MESSAGE, "network");
    default:
      // Never surface raw server/internal messages
      return new ApiError(GENERIC_MESSAGE, "unknown");
  }
}

export async function call<TReq, TRes>(name: string, data: TReq): Promise<TRes> {
  try {
    const [{ httpsCallable }, fns] = await Promise.all([import("firebase/functions"), getFns()]);
    // The callable SDK encodes `undefined` as `null`, which the strict server schemas reject:
    // drop omitted optional fields before sending.
    const payload = JSON.parse(JSON.stringify(data)) as TReq;
    const res = await httpsCallable<TReq, TRes>(fns, name, { timeout: 25_000 })(payload);
    return res.data;
  } catch (err) {
    throw normalise(err);
  }
}

export interface CreateBookingPayload {
  fullName: string;
  mobile: string;
  pickupCityId: string;
  dropLocation: string;
  pickupDate: string;
  pickupTime: string;
  vehicleId: string;
  acceptedTerms: true;
  idempotencyKey: string;
  fillMs?: number;
  website?: string;
}

export const api = {
  createBooking: (p: CreateBookingPayload) => call<CreateBookingPayload, CreateBookingResult>("createBooking", p),
  getBookingByToken: (reference: string, token: string) =>
    call<{ reference: string; token: string }, PublicBookingView>("getBookingByToken", { reference, token }),
  requestTrackingOtp: (reference: string, mobile: string) =>
    call<{ reference: string; mobile: string }, { otpAvailable: boolean }>("requestTrackingOtp", { reference, mobile }),
  verifyTrackingOtp: (reference: string, mobile: string, otp: string) =>
    call<
      { reference: string; mobile: string; otp: string },
      { booking: PublicBookingView; accessToken: string; accessExpiresAt: string }
    >("verifyTrackingOtp", { reference, mobile, otp }),
  submitEnquiry: (p: { name: string; mobile: string; message: string; fillMs?: number; website?: string }) =>
    call<typeof p, { ok: true }>("submitEnquiry", p),

  submitPartnerApplication: (p: {
    name: string;
    email: string;
    mobile: string;
    experienceYears: string;
    licenseNumber: string;
    vehicleId?: string;
    manufactureYear?: string;
    consent: true;
    fillMs?: number;
    website?: string;
  }) => call<typeof p, { ok: true }>("submitPartnerApplication", p),

  // --- admin ---
  adminDashboardStats: () => call<Record<string, never>, DashboardStats>("adminDashboardStats", {}),
  adminCreateBooking: (p: Record<string, unknown>) => call<typeof p, { id: string; reference: string }>("adminCreateBooking", p),
  adminUpdateBooking: (bookingId: string, changes: Record<string, unknown>) =>
    call<{ bookingId: string; changes: Record<string, unknown> }, { ok: true }>("adminUpdateBooking", { bookingId, changes }),
  adminAddNote: (bookingId: string, note: string) => call<{ bookingId: string; note: string }, { ok: true }>("adminAddNote", { bookingId, note }),
  adminSetQuotation: (bookingId: string, amount: number, customerNote?: string) =>
    call<{ bookingId: string; amount: number; customerNote?: string }, { ok: true }>("adminSetQuotation", { bookingId, amount, customerNote }),
  adminChangeStatus: (bookingId: string, to: string, reason?: string) =>
    call<{ bookingId: string; to: string; reason?: string }, { ok: true }>("adminChangeStatus", { bookingId, to, reason }),
  adminUpdateVehicle: (p: VehicleSettingsInput) => call<VehicleSettingsInput, { ok: true }>("adminUpdateVehicle", p),
  adminUpdateSettings: (p: { public?: PublicSettings; notifications?: unknown }) => call<typeof p, { ok: true }>("adminUpdateSettings", p),
};
