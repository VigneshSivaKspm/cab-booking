import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { z } from "zod";
import { bookingReferenceSchema, mobileSchema, otpSchema, PublicBookingView } from "../shared";
import { db } from "../lib/admin";
import { hmac, randomOtp, randomToken, safeEqualHex, sha256 } from "../lib/crypto";
import { callableBase, clientIpHash, isConfigured, parseOrThrow, toSafeError } from "../lib/http";
import { consumeRateLimit } from "../lib/rateLimit";
import { issueAccessToken } from "../lib/tokens";
import { toPublicView } from "../lib/view";
import { getNotificationPrefs } from "../lib/settings";
import { sendTemplateSms, MSG91_AUTH_KEY } from "../notifications/providers/sms";

const INVALID_ACCESS = "This booking link is invalid or has expired. Please verify with your mobile number.";
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_ACCESS_TTL_MS = 24 * 3600 * 1000;

/** Look up a booking by its reference; returns undefined when unknown. */
async function findByReference(reference: string) {
  const refSnap = await db.collection("booking_refs").doc(reference).get();
  if (!refSnap.exists) return undefined;
  const bookingSnap = await db.collection("bookings").doc(refSnap.data()!.bookingId).get();
  return bookingSnap.exists ? bookingSnap : undefined;
}

/** View a booking using the expiring access token issued at creation / OTP verification. */
export const getBookingByToken = onCall(callableBase, async (request): Promise<PublicBookingView> => {
  try {
    const { reference, token } = parseOrThrow(
      z.object({ reference: bookingReferenceSchema, token: z.string().min(20).max(100) }).strict(),
      request.data,
    );
    await consumeRateLimit("track:ip", clientIpHash(request), 40, 900);

    const tokenSnap = await db.collection("booking_access_tokens").doc(sha256(`tok:${token}`)).get();
    const t = tokenSnap.data();
    if (!t || t.reference !== reference || (t.expireAt as Timestamp).toMillis() < Date.now()) {
      throw new HttpsError("permission-denied", INVALID_ACCESS, { code: "ACCESS_INVALID" });
    }
    const booking = await db.collection("bookings").doc(t.bookingId).get();
    if (!booking.exists) throw new HttpsError("permission-denied", INVALID_ACCESS, { code: "ACCESS_INVALID" });
    return toPublicView(booking.data()!);
  } catch (err) {
    throw toSafeError(err, "getBookingByToken");
  }
});

/**
 * Step 1 of OTP verification. The response never reveals whether a
 * reference/mobile pair exists (anti-enumeration). If SMS OTP is not
 * configured the client is told so and shown the support channels.
 */
export const requestTrackingOtp = onCall(
  { ...callableBase, secrets: [MSG91_AUTH_KEY] },
  async (request): Promise<{ otpAvailable: boolean }> => {
    try {
      const { reference, mobile } = parseOrThrow(
        z.object({ reference: bookingReferenceSchema, mobile: mobileSchema }).strict(),
        request.data,
      );
      const prefs = await getNotificationPrefs();
      const templateId = prefs.smsTemplates["tracking_otp"] ?? "";
      const otpAvailable = isConfigured(MSG91_AUTH_KEY.value()) && isConfigured(templateId);
      if (!otpAvailable) return { otpAvailable: false };

      await consumeRateLimit("otp:ip", clientIpHash(request), 10, 900);
      await consumeRateLimit("otp:ref", reference, 4, 900);
      await consumeRateLimit("otp:mobile", mobile, 4, 900);

      const booking = await findByReference(reference);
      if (booking && booking.data()!.mobile === mobile) {
        const otp = randomOtp();
        const salt = randomToken(16);
        await db.collection("tracking_otps").doc(sha256(`otp:${reference}`)).set({
          bookingId: booking.id,
          salt,
          otpHash: hmac(salt, otp),
          attempts: 0,
          expireAt: Timestamp.fromMillis(Date.now() + OTP_TTL_MS),
          createdAt: FieldValue.serverTimestamp(),
        });
        try {
          await sendTemplateSms({ mobileE164: mobile, templateId, variables: [otp] });
        } catch (e) {
          console.error("[requestTrackingOtp] SMS failed", e instanceof Error ? e.message : e);
        }
      }
      return { otpAvailable: true };
    } catch (err) {
      throw toSafeError(err, "requestTrackingOtp");
    }
  },
);

/** Step 2: verify the OTP, return the booking and a 24h access token. */
export const verifyTrackingOtp = onCall(callableBase, async (request) => {
  try {
    const { reference, mobile, otp } = parseOrThrow(
      z.object({ reference: bookingReferenceSchema, mobile: mobileSchema, otp: otpSchema }).strict(),
      request.data,
    );
    await consumeRateLimit("otpv:ip", clientIpHash(request), 20, 900);

    const otpRef = db.collection("tracking_otps").doc(sha256(`otp:${reference}`));
    const verdict = await db.runTransaction(async (tx) => {
      const snap = await tx.get(otpRef);
      const d = snap.data();
      if (!d || (d.expireAt as Timestamp).toMillis() < Date.now() || d.attempts >= OTP_MAX_ATTEMPTS) return { ok: false as const };
      if (!safeEqualHex(hmac(d.salt, otp), d.otpHash)) {
        tx.update(otpRef, { attempts: d.attempts + 1 });
        return { ok: false as const };
      }
      tx.delete(otpRef);
      return { ok: true as const, bookingId: d.bookingId as string };
    });
    if (!verdict.ok) {
      throw new HttpsError("permission-denied", "The code is incorrect or has expired. Please request a new one.", { code: "OTP_INVALID" });
    }
    const snap = await db.collection("bookings").doc(verdict.bookingId).get();
    const data = snap.data();
    if (!data || data.mobile !== mobile) throw new HttpsError("permission-denied", INVALID_ACCESS, { code: "ACCESS_INVALID" });

    const { token, expiresAt } = await issueAccessToken(snap.id, reference, OTP_ACCESS_TTL_MS, "otp");
    return { booking: toPublicView(data), accessToken: token, accessExpiresAt: expiresAt.toISOString() };
  } catch (err) {
    throw toSafeError(err, "verifyTrackingOtp");
  }
});
