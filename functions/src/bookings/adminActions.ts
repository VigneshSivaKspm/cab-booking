import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { z } from "zod";
import {
  adminBookingEditSchema,
  BookingStatus,
  BUSINESS_TIMEZONE,
  canTransition,
  compactDateInIst,
  createAdminBookingSchema,
  getPickupCityName,
  getVehicleName,
  istToUtc,
  longText,
  LIMITS,
  quotationAmountSchema,
  reasonSchema,
  STATUS_LABELS,
  utcToIstParts,
  checkPickupTiming,
  PICKUP_TIMING_MESSAGES,
} from "../shared";
import { db } from "../lib/admin";
import { randomReferenceSuffix } from "../lib/crypto";
import { auditDoc } from "../lib/audit";
import { callableBase, GENERIC_FAILURE, parseOrThrow, toSafeError } from "../lib/http";
import { Actor, requireStaff } from "../lib/staff";

const bookingIdSchema = z.string().min(10).max(40).regex(/^[A-Za-z0-9]+$/);

async function loadForUpdate(tx: FirebaseFirestore.Transaction, bookingId: string) {
  const ref = db.collection("bookings").doc(bookingId);
  const snap = await tx.get(ref);
  if (!snap.exists) throw new HttpsError("not-found", "Booking not found.");
  return { ref, data: snap.data()! };
}

function historyEntry(status: BookingStatus, actor: Actor, note: string | null) {
  return { status, at: Timestamp.now(), by: actor.email || actor.uid, note };
}

/** Manual booking (phone / WhatsApp / walk-in). Same whitelist and rules as customers. */
export const adminCreateBooking = onCall(callableBase, async (request) => {
  try {
    const actor = await requireStaff(request, "manageBookings");
    const now = new Date();
    const input = parseOrThrow(createAdminBookingSchema(() => now), request.data);
    const pickupAt = istToUtc(input.pickupDate, input.pickupTime)!;
    const bookingRef = db.collection("bookings").doc();

    const reference = await db.runTransaction(async (tx) => {
      let ref = "";
      for (let i = 0; i < 6 && !ref; i++) {
        const candidate = `CAB-${compactDateInIst(now)}-${randomReferenceSuffix(6)}`;
        if (!(await tx.get(db.collection("booking_refs").doc(candidate))).exists) ref = candidate;
      }
      if (!ref) throw new HttpsError("internal", GENERIC_FAILURE);
      const created = Timestamp.fromDate(now);
      tx.create(bookingRef, {
        id: bookingRef.id,
        reference: ref,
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
        internalNotes: input.internalNote
          ? [{ text: input.internalNote, by: actor.email || actor.uid, at: created }]
          : [],
        source: input.source,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        statusHistory: [{ status: "pending", at: created, by: actor.email || actor.uid, note: `Created manually (${input.source})` }],
        termsAcknowledged: false,
        termsAcknowledgedAt: null,
        termsVersion: null,
        idempotencyRef: null,
      });
      tx.create(db.collection("booking_refs").doc(ref), { bookingId: bookingRef.id, createdAt: created });
      const a = auditDoc({ actor, action: "booking.create_manual", bookingId: bookingRef.id, reference: ref, details: { source: input.source } });
      tx.create(a.ref, a.data);
      return ref;
    });
    return { id: bookingRef.id, reference };
  } catch (err) {
    throw toSafeError(err, "adminCreateBooking");
  }
});

/** Edit customer-facing details. The pickup-city whitelist is re-applied. */
export const adminUpdateBooking = onCall(callableBase, async (request) => {
  try {
    const actor = await requireStaff(request, "manageBookings");
    const { bookingId, changes } = parseOrThrow(
      z.object({ bookingId: bookingIdSchema, changes: adminBookingEditSchema }).strict(),
      request.data,
    );
    await db.runTransaction(async (tx) => {
      const { ref, data } = await loadForUpdate(tx, bookingId);
      if (["completed", "cancelled", "rejected"].includes(data.status)) {
        throw new HttpsError("failed-precondition", "Closed bookings cannot be edited.");
      }
      const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
      const before: Record<string, unknown> = {};
      const after: Record<string, unknown> = {};
      const track = (key: string, prev: unknown, next: unknown) => {
        if (prev !== next) {
          before[key] = prev;
          after[key] = next;
        }
      };
      if (changes.fullName !== undefined) {
        track("fullName", data.fullName, changes.fullName);
        update.fullName = changes.fullName;
        update.nameLower = changes.fullName.toLowerCase();
      }
      if (changes.mobile !== undefined) { track("mobile", data.mobile, changes.mobile); update.mobile = changes.mobile; }
      if (changes.pickupCityId !== undefined) {
        // pickupCityId was validated against the whitelist; name is derived server-side
        track("pickupCityId", data.pickupCityId, changes.pickupCityId);
        update.pickupCityId = changes.pickupCityId;
        update.pickupCityName = getPickupCityName(changes.pickupCityId);
      }
      if (changes.dropLocation !== undefined) { track("dropLocation", data.dropLocation, changes.dropLocation); update.dropLocation = changes.dropLocation; }
      if (changes.vehicleId !== undefined) {
        track("vehicleId", data.vehicleId, changes.vehicleId);
        update.vehicleId = changes.vehicleId;
        update.vehicleName = getVehicleName(changes.vehicleId);
      }
      if (changes.pickupDate !== undefined || changes.pickupTime !== undefined) {
        const current = utcToIstParts((data.pickupAt as Timestamp).toDate());
        const date = changes.pickupDate ?? current.date;
        const time = changes.pickupTime ?? current.time;
        const at = istToUtc(date, time);
        if (!at) throw new HttpsError("invalid-argument", "Please select a valid pickup date and time.");
        if (at.getTime() !== (data.pickupAt as Timestamp).toMillis()) {
          const issue = checkPickupTiming(date, time);
          if (issue) throw new HttpsError("invalid-argument", PICKUP_TIMING_MESSAGES[issue]);
          track("pickupAt", (data.pickupAt as Timestamp).toDate().toISOString(), at.toISOString());
          update.pickupAt = Timestamp.fromDate(at);
        }
      }
      if (Object.keys(after).length === 0) return;
      tx.update(ref, update);
      const a = auditDoc({ actor, action: "booking.update", bookingId, reference: data.reference, details: { before, after } });
      tx.create(a.ref, a.data);
    });
    return { ok: true };
  } catch (err) {
    throw toSafeError(err, "adminUpdateBooking");
  }
});

export const adminAddNote = onCall(callableBase, async (request) => {
  try {
    const actor = await requireStaff(request, "manageBookings");
    const { bookingId, note } = parseOrThrow(
      z.object({ bookingId: bookingIdSchema, note: longText(LIMITS.noteMax, "Note").pipe(z.string().min(1, "Note is empty.")) }).strict(),
      request.data,
    );
    await db.runTransaction(async (tx) => {
      const { ref, data } = await loadForUpdate(tx, bookingId);
      const notes = ((data.internalNotes ?? []) as unknown[]).slice(-99);
      notes.push({ text: note, by: actor.email || actor.uid, at: Timestamp.now() });
      tx.update(ref, { internalNotes: notes, updatedAt: FieldValue.serverTimestamp() });
      const a = auditDoc({ actor, action: "booking.note", bookingId, reference: data.reference });
      tx.create(a.ref, a.data);
    });
    return { ok: true };
  } catch (err) {
    throw toSafeError(err, "adminAddNote");
  }
});

/** Provide (or revise) a quotation. Moves the booking to "quotation_provided". */
export const adminSetQuotation = onCall(callableBase, async (request) => {
  try {
    const actor = await requireStaff(request, "manageBookings");
    const { bookingId, amount, customerNote } = parseOrThrow(
      z
        .object({
          bookingId: bookingIdSchema,
          amount: quotationAmountSchema,
          customerNote: longText(500, "Customer note").optional(),
        })
        .strict(),
      request.data,
    );
    await db.runTransaction(async (tx) => {
      const { ref, data } = await loadForUpdate(tx, bookingId);
      const from = data.status as BookingStatus;
      if (from !== "quotation_provided" && !canTransition(from, "quotation_provided")) {
        throw new HttpsError("failed-precondition", `A quotation cannot be provided while the booking is ${STATUS_LABELS[from]}.`);
      }
      const update: Record<string, unknown> = {
        quotationAmount: amount,
        customerNote: customerNote || null,
        status: "quotation_provided",
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (from !== "quotation_provided") {
        update.statusHistory = [...(data.statusHistory ?? []), historyEntry("quotation_provided", actor, null)];
      }
      tx.update(ref, update);
      const a = auditDoc({
        actor,
        action: "booking.quotation",
        bookingId,
        reference: data.reference,
        details: { previous: data.quotationAmount ?? null, amount, from },
      });
      tx.create(a.ref, a.data);
    });
    return { ok: true };
  } catch (err) {
    throw toSafeError(err, "adminSetQuotation");
  }
});

const statusChangeSchema = z
  .object({
    bookingId: bookingIdSchema,
    to: z.enum(["under_review", "confirmed", "rejected", "cancelled", "completed"]),
    reason: reasonSchema.optional(),
  })
  .strict();

/** Review / confirm / reject / cancel / complete — validated against the transition table. */
export const adminChangeStatus = onCall(callableBase, async (request) => {
  try {
    const actor = await requireStaff(request, "manageBookings");
    const { bookingId, to, reason } = parseOrThrow(statusChangeSchema, request.data);
    if ((to === "rejected" || to === "cancelled") && !reason) {
      throw new HttpsError("invalid-argument", `Please provide a reason to ${to === "rejected" ? "reject" : "cancel"} this booking.`);
    }
    await db.runTransaction(async (tx) => {
      const { ref, data } = await loadForUpdate(tx, bookingId);
      const from = data.status as BookingStatus;
      if (!canTransition(from, to)) {
        throw new HttpsError("failed-precondition", `A booking that is ${STATUS_LABELS[from]} cannot be changed to ${STATUS_LABELS[to]}.`, { code: "INVALID_TRANSITION" });
      }
      if (to === "confirmed" && !(typeof data.quotationAmount === "number" && data.quotationAmount > 0)) {
        throw new HttpsError("failed-precondition", "Provide a quotation before confirming the booking.", { code: "QUOTATION_REQUIRED" });
      }
      const update: Record<string, unknown> = {
        status: to,
        updatedAt: FieldValue.serverTimestamp(),
        statusHistory: [...(data.statusHistory ?? []), historyEntry(to, actor, reason ?? null)],
      };
      if (to === "rejected" || to === "cancelled") {
        update[to === "rejected" ? "rejectionReason" : "cancellationReason"] = reason;
        update.customerNote = reason ?? null;
      }
      tx.update(ref, update);
      const a = auditDoc({ actor, action: `booking.status.${to}`, bookingId, reference: data.reference, details: { from, to, reason: reason ?? null } });
      tx.create(a.ref, a.data);
    });
    return { ok: true };
  } catch (err) {
    throw toSafeError(err, "adminChangeStatus");
  }
});
