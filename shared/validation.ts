import { z } from "zod";
import { isApprovedPickupCityId, UNAUTHORIZED_CITY_MESSAGE } from "./cities";
import { isVehicleId, VEHICLE_IDS } from "./vehicles";
import { isValidDateString, isValidTimeString, istToUtc, todayInIst } from "./time";

/* ------------------------------------------------------------------ */
/* Limits                                                              */
/* ------------------------------------------------------------------ */

export const LIMITS = {
  nameMin: 2,
  nameMax: 80,
  dropMin: 3,
  dropMax: 200,
  noteMax: 1000,
  reasonMin: 3,
  reasonMax: 500,
  messageMax: 1500,
  /** Furthest future pickup we accept (days). */
  maxAdvanceDays: 540,
  quotationMax: 10_000_000,
} as const;

/* eslint-disable no-control-regex */
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/;
const HTML_CHARS = /[<>]/;
/** Letters (any script), combining marks, spaces and common name punctuation. */
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}\p{N} .'’,\-]*$/u;

/* ------------------------------------------------------------------ */
/* Mobile numbers                                                      */
/* ------------------------------------------------------------------ */

/**
 * Normalise an Indian mobile number to E.164 (+91XXXXXXXXXX).
 * Accepts: 9876543210, 09876543210, 919876543210, +91 98765-43210 …
 * Returns null when it is not a valid 10-digit Indian mobile number
 * (must start with 6, 7, 8 or 9).
 */
export function normalizeIndianMobile(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let digits = input.replace(/[\s\-().]/g, "");
  if (/[^\d+]/.test(digits)) return null;
  if (digits.startsWith("+")) {
    if (!digits.startsWith("+91")) return null;
    digits = digits.slice(3);
  } else if (digits.startsWith("0091")) {
    digits = digits.slice(4);
  } else if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  return `+91${digits}`;
}

export function maskMobile(e164: string): string {
  return e164.length >= 6 ? `${e164.slice(0, 3)}${"•".repeat(e164.length - 7)}${e164.slice(-4)}` : "••••";
}

/* ------------------------------------------------------------------ */
/* Field schemas                                                       */
/* ------------------------------------------------------------------ */

const collapse = (s: string) => s.replace(/\s+/g, " ").trim();

export const fullNameSchema = z
  .string({ error: "Please enter your full name." })
  .transform(collapse)
  .pipe(
    z
      .string()
      .min(LIMITS.nameMin, "Please enter your full name.")
      .max(LIMITS.nameMax, `Name must be at most ${LIMITS.nameMax} characters.`)
      .regex(NAME_RE, "Name can contain letters, spaces and . ' , - only."),
  );

export const mobileSchema = z
  .string({ error: "Please enter your mobile number." })
  .min(1, "Please enter your mobile number.")
  .max(25, "Please enter a valid 10-digit Indian mobile number.")
  .transform((v, ctx) => {
    const normalized = normalizeIndianMobile(v);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message: "Please enter a valid 10-digit Indian mobile number.",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const pickupCityIdSchema = z
  .string({ error: UNAUTHORIZED_CITY_MESSAGE })
  .min(1, "Please select your pickup city.")
  .refine((v) => isApprovedPickupCityId(v), { error: UNAUTHORIZED_CITY_MESSAGE });

export const dropLocationSchema = z
  .string({ error: "Please enter your destination." })
  .transform(collapse)
  .pipe(
    z
      .string()
      .min(LIMITS.dropMin, "Please enter your destination.")
      .max(LIMITS.dropMax, `Destination must be at most ${LIMITS.dropMax} characters.`)
      .refine((v) => !CONTROL_CHARS.test(v), "Destination contains invalid characters.")
      .refine((v) => !HTML_CHARS.test(v), "Destination cannot contain < or > characters."),
  );

export const pickupDateSchema = z
  .string({ error: "Please select a pickup date." })
  .refine(isValidDateString, "Please select a valid pickup date.");

export const pickupTimeSchema = z
  .string({ error: "Please select a pickup time." })
  .refine(isValidTimeString, "Please select a valid pickup time.");

export const vehicleIdSchema = z
  .string({ error: "Please choose a vehicle." })
  .min(1, "Please choose a vehicle.")
  .refine(isVehicleId, `Please choose one of: ${VEHICLE_IDS.length} available vehicle categories.`);

export const idempotencyKeySchema = z
  .string({ error: "Invalid request." })
  .regex(/^[A-Za-z0-9_-]{16,64}$/, "Invalid request.");

export const optionalText = (max: number, label = "Text") =>
  z
    .string()
    .transform(collapse)
    .pipe(
      z
        .string()
        .max(max, `${label} must be at most ${max} characters.`)
        .refine((v) => !CONTROL_CHARS.test(v), `${label} contains invalid characters.`),
    );

/** Free-form multi-line text (notes, enquiries). Allows newlines/tabs. */
export const longText = (max: number, label = "Text") =>
  z
    .string()
    .transform((s) => s.replace(/\r\n/g, "\n").trim())
    .pipe(
      z
        .string()
        .max(max, `${label} must be at most ${max} characters.`)
        .refine((v) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/.test(v), `${label} contains invalid characters.`),
    );

/* ------------------------------------------------------------------ */
/* Pickup date-time rules                                              */
/* ------------------------------------------------------------------ */

export type PickupTimingIssue = "past" | "too_far" | "invalid" | null;

export function checkPickupTiming(date: string, time: string, now: Date = new Date()): PickupTimingIssue {
  const at = istToUtc(date, time);
  if (!at) return "invalid";
  if (at.getTime() <= now.getTime()) return "past";
  if (at.getTime() - now.getTime() > LIMITS.maxAdvanceDays * 86_400_000) return "too_far";
  return null;
}

export const PICKUP_TIMING_MESSAGES: Record<Exclude<PickupTimingIssue, null>, string> = {
  past: "Pickup date and time must be in the future (IST).",
  too_far: `Pickup date cannot be more than ${LIMITS.maxAdvanceDays} days ahead.`,
  invalid: "Please select a valid pickup date and time.",
};

/* ------------------------------------------------------------------ */
/* Booking request schemas                                             */
/* ------------------------------------------------------------------ */

const bookingFields = {
  fullName: fullNameSchema,
  mobile: mobileSchema,
  pickupCityId: pickupCityIdSchema,
  dropLocation: dropLocationSchema,
  pickupDate: pickupDateSchema,
  pickupTime: pickupTimeSchema,
  vehicleId: vehicleIdSchema,
};

function timingRefinement<T extends { pickupDate: string; pickupTime: string }>(now: () => Date) {
  return (val: T, ctx: z.RefinementCtx) => {
    const issue = checkPickupTiming(val.pickupDate, val.pickupTime, now());
    if (issue) {
      ctx.addIssue({
        code: "custom",
        path: [issue === "past" || issue === "too_far" ? "pickupTime" : "pickupDate"],
        message: PICKUP_TIMING_MESSAGES[issue],
      });
    }
  };
}

/**
 * Customer-facing booking form schema (used by the browser and also, with
 * its own clock, by the Cloud Function — the server never trusts the
 * browser's validation).
 */
export function createBookingFormSchema(now: () => Date = () => new Date()) {
  return z
    .object({
      ...bookingFields,
      acceptedTerms: z.literal(true, {
        error: "Please accept the privacy policy and booking terms to continue.",
      }),
    })
    .superRefine(timingRefinement(now));
}

/** Full payload accepted by the createBooking Cloud Function. */
export function createBookingRequestSchema(now: () => Date = () => new Date()) {
  return z
    .object({
      ...bookingFields,
      acceptedTerms: z.literal(true, {
        error: "Please accept the privacy policy and booking terms to continue.",
      }),
      idempotencyKey: idempotencyKeySchema,
      /** Milliseconds the visitor spent on the form (anti-bot heuristic). */
      fillMs: z.number().int().min(0).max(86_400_000).optional(),
      /** Honeypot — real users never fill this in. */
      website: z.string().max(200).optional(),
    })
    .strict()
    .superRefine(timingRefinement(now));
}

export type BookingFormValues = z.input<ReturnType<typeof createBookingFormSchema>>;
export type BookingFormData = z.output<ReturnType<typeof createBookingFormSchema>>;
export type BookingRequest = z.output<ReturnType<typeof createBookingRequestSchema>>;

/* ------------------------------------------------------------------ */
/* Admin schemas                                                       */
/* ------------------------------------------------------------------ */

export const quotationAmountSchema = z
  .number({ error: "Enter the quotation amount." })
  .finite()
  .positive("Quotation amount must be greater than zero.")
  .max(LIMITS.quotationMax, "Quotation amount is too large.")
  .transform((n) => Math.round(n * 100) / 100);

export const reasonSchema = z
  .string({ error: "A reason is required." })
  .transform(collapse)
  .pipe(
    z
      .string()
      .min(LIMITS.reasonMin, "Please provide a reason.")
      .max(LIMITS.reasonMax, `Reason must be at most ${LIMITS.reasonMax} characters.`),
  );

/** Admin manual booking: same rules as customers (whitelist included). */
export function createAdminBookingSchema(now: () => Date = () => new Date()) {
  return z
    .object({
      ...bookingFields,
      source: z.enum(["phone", "whatsapp", "walk_in", "other"]),
      internalNote: longText(LIMITS.noteMax, "Note").optional(),
    })
    .strict()
    .superRefine(timingRefinement(now));
}

/** Admin edit: any subset of customer fields; city whitelist still enforced. */
export const adminBookingEditSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    mobile: mobileSchema.optional(),
    pickupCityId: pickupCityIdSchema.optional(),
    dropLocation: dropLocationSchema.optional(),
    pickupDate: pickupDateSchema.optional(),
    pickupTime: pickupTimeSchema.optional(),
    vehicleId: vehicleIdSchema.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update.");

export const enquirySchema = z
  .object({
    name: fullNameSchema,
    mobile: mobileSchema,
    message: longText(LIMITS.messageMax, "Message").pipe(z.string().min(5, "Please enter your message.")),
    website: z.string().max(200).optional(),
    fillMs: z.number().int().min(0).max(86_400_000).optional(),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* "Attach your vehicle" applications (drivers and vehicle owners)     */
/* ------------------------------------------------------------------ */

/** Selectable years of manufacture: this year (IST) and the 25 before it. */
export function manufactureYears(now: Date = new Date()): number[] {
  const year = Number(todayInIst(now).slice(0, 4));
  return Array.from({ length: 26 }, (_, i) => year - i);
}

const emailSchema = z
  .string({ error: "Please enter your e-mail address." })
  .trim()
  .min(1, "Please enter your e-mail address.")
  .max(254, "Please enter a valid e-mail address.")
  .pipe(z.email("Please enter a valid e-mail address."));

const LICENSE_MESSAGE = "Please enter a valid driving license number.";
const licenseNumberSchema = z
  .string({ error: LICENSE_MESSAGE })
  .transform((s) => collapse(s).toUpperCase())
  .pipe(
    z
      .string()
      .regex(/^[A-Z0-9][A-Z0-9 /-]{6,18}[A-Z0-9]$/, LICENSE_MESSAGE)
      .refine((v) => v.replace(/\D/g, "").length >= 6, LICENSE_MESSAGE),
  );

/** Text inputs stay strings here so the browser and the Cloud Function can share one schema. */
export const partnerApplicationSchema = z
  .object({
    name: fullNameSchema,
    email: emailSchema,
    mobile: mobileSchema,
    experienceYears: z
      .string({ error: "Please enter your years of experience." })
      .trim()
      .regex(/^(\d|[1-5]\d|60)$/, "Enter your experience in whole years (0 to 60)."),
    licenseNumber: licenseNumberSchema,
    vehicleId: z.union([z.literal(""), vehicleIdSchema]).optional(),
    manufactureYear: z
      .string()
      .refine((v) => v === "" || manufactureYears().some((y) => String(y) === v), "Please select a year from the list.")
      .optional(),
    consent: z.literal(true, { error: "Please agree so we can use these details to review your application." }),
    website: z.string().max(200).optional(),
    fillMs: z.number().int().min(0).max(86_400_000).optional(),
  })
  .strict();

export const bookingReferenceSchema = z
  .string({ error: "Invalid booking reference." })
  .transform((s) => s.trim().toUpperCase())
  .pipe(z.string().regex(/^CAB-\d{8}-[A-HJ-NP-Z2-9]{6}$/, "Invalid booking reference."));

export const otpSchema = z.string().regex(/^\d{6}$/, "Enter the 6-digit code.");
