import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import {
  CreateBookingResult,
  createBookingRequestSchema,
  getPickupCityName,
  getVehicleName,
  compactDateInIst,
  istToUtc,
  BUSINESS_TIMEZONE,
} from "../shared";
import { db } from "../lib/admin";
import { randomReferenceSuffix, sha256 } from "../lib/crypto";
import { callableBase, clientIpHash, GENERIC_FAILURE, parseOrThrow, toSafeError } from "../lib/http";
import { consumeRateLimit } from "../lib/rateLimit";
import { issueAccessToken } from "../lib/tokens";
import { toPublicView } from "../lib/view";

export const TERMS_VERSION = "2026-12-draft-1";
const MIN_FILL_MS = 2000;
const REPLAY_MESSAGE = GENERIC_FAILURE;

/**
 * Public booking submission. Everything is validated again here — the
 * browser is never trusted. The approved pickup-city whitelist and the
 * vehicle list are enforced by the shared schema, and the display names
 * stored on the booking are derived server-side from the validated ids.
 */
export const createBooking = onCall(callableBase, async (request): Promise<CreateBookingResult> => {
  try {
    const now = new Date();
    const input = parseOrThrow(createBookingRequestSchema(() => now), request.data);

    // Anti-bot heuristics (App Check is the primary control)
    if ((input.website ?? "") !== "" || (input.fillMs !== undefined && input.fillMs < MIN_FILL_MS)) {
      throw new HttpsError("invalid-argument", REPLAY_MESSAGE, { code: "REJECTED" });
    }

    const idemRef = db.collection("idempotency_keys").doc(sha256(`idem:${input.idempotencyKey}`));

    // Replay of an already-processed request → return the original booking (no duplicate)
    const existing = await idemRef.get();
    if (existing.exists) return await replay(existing.data()?.bookingId as string);

    await consumeRateLimit("create:ip", clientIpHash(request), 8, 3600);
    await consumeRateLimit("create:mobile", input.mobile, 5, 3600);

    const pickupAt = istToUtc(input.pickupDate, input.pickupTime);
    if (!pickupAt) throw new HttpsError("invalid-argument", "Please select a valid pickup date and time.");

    const fingerprint = sha256(
      ["fp", input.mobile, pickupAt.toISOString(), input.pickupCityId, input.vehicleId, input.dropLocation.toLowerCase()].join("|"),
    );
    const fpRef = db.collection("booking_fingerprints").doc(fingerprint);
    const bookingRef = db.collection("bookings").doc();

    const result: { replayId?: string; reference?: string } = await db.runTransaction(async (tx) => {
      const [idemSnap, fpSnap] = await Promise.all([tx.get(idemRef), tx.get(fpRef)]);
      if (idemSnap.exists) return { replayId: idemSnap.data()?.bookingId as string };

      if (fpSnap.exists) {
        const fp = fpSnap.data() as { createdAt: Timestamp; reference: string; bookingId: string };
        const linked = await tx.get(db.collection("bookings").doc(fp.bookingId));
        const closed = !["pending", "under_review", "quotation_provided", "confirmed"].includes(linked.data()?.status);
        if (!closed && now.getTime() - fp.createdAt.toMillis() < 24 * 3600 * 1000) {
          throw new HttpsError(
            "already-exists",
            "A booking request with these details was already received. Please contact us if you need to change it.",
            { code: "DUPLICATE_BOOKING", reference: fp.reference },
          );
        }
      }

      // Unique, unguessable reference: CAB-YYYYMMDD-XXXXXX (reserved in booking_refs)
      let reference = "";
      for (let attempt = 0; attempt < 6; attempt++) {
        const candidate = `CAB-${compactDateInIst(now)}-${randomReferenceSuffix(6)}`;
        const refSnap = await tx.get(db.collection("booking_refs").doc(candidate));
        if (!refSnap.exists) {
          reference = candidate;
          break;
        }
      }
      if (!reference) throw new HttpsError("internal", GENERIC_FAILURE);

      const created = Timestamp.fromDate(now);
      const booking = {
        id: bookingRef.id,
        reference,
        fullName: input.fullName,
        nameLower: input.fullName.toLowerCase(),
        mobile: input.mobile,
        pickupCityId: input.pickupCityId,
        pickupCityName: getPickupCityName(input.pickupCityId),
        dropLocation: input.dropLocation,
        pickupAt: Timestamp.fromDate(pickupAt),
        timezone: BUSINESS_TIMEZONE,
        vehicleId: input.vehicleId,
        vehicleName: getVehicleName(input.vehicleId),
        status: "pending",
        quotationAmount: null,
        currency: "INR",
        customerNote: null,
        internalNotes: [] as unknown[],
        source: "website",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        statusHistory: [{ status: "pending", at: created, by: "customer", note: null }],
        termsAcknowledged: true,
        termsAcknowledgedAt: created,
        termsVersion: TERMS_VERSION,
        idempotencyRef: idemRef.id,
      };

      tx.create(bookingRef, booking);
      tx.create(db.collection("booking_refs").doc(reference), { bookingId: bookingRef.id, createdAt: created });
      tx.create(idemRef, {
        bookingId: bookingRef.id,
        createdAt: created,
        expireAt: Timestamp.fromMillis(now.getTime() + 7 * 24 * 3600 * 1000),
      });
      tx.set(fpRef, {
        reference,
        bookingId: bookingRef.id,
        createdAt: created,
        expireAt: Timestamp.fromMillis(now.getTime() + 48 * 3600 * 1000),
      });
      return { reference };
    });

    if (result.replayId) return await replay(result.replayId);
    if (!result.reference) throw new HttpsError("internal", GENERIC_FAILURE);

    const snap = await bookingRef.get();
    const { token, expiresAt } = await issueAccessToken(bookingRef.id, result.reference);
    return {
      reference: result.reference,
      status: "pending",
      accessToken: token,
      accessExpiresAt: expiresAt.toISOString(),
      booking: toPublicView(snap.data()!),
      duplicate: false,
    };
  } catch (err) {
    throw toSafeError(err, "createBooking");
  }
});

async function replay(bookingId: string): Promise<CreateBookingResult> {
  const snap = await db.collection("bookings").doc(bookingId).get();
  if (!snap.exists) throw new HttpsError("internal", GENERIC_FAILURE);
  const data = snap.data()!;
  const { token, expiresAt } = await issueAccessToken(bookingId, data.reference);
  return {
    reference: data.reference,
    status: data.status,
    accessToken: token,
    accessExpiresAt: expiresAt.toISOString(),
    booking: toPublicView(data),
    duplicate: true,
  };
}
