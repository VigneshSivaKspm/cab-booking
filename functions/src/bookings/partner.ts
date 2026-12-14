import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { getVehicleCategory, partnerApplicationSchema } from "../shared";
import { db } from "../lib/admin";
import { callableBase, clientIpHash, GENERIC_FAILURE, parseOrThrow, toSafeError } from "../lib/http";
import { consumeRateLimit } from "../lib/rateLimit";

/** "Attach your vehicle" form. Stored for owner/admin review; rate-limited and honeypot-protected. */
export const submitPartnerApplication = onCall(callableBase, async (request) => {
  try {
    const input = parseOrThrow(partnerApplicationSchema, request.data);
    if ((input.website ?? "") !== "" || (input.fillMs !== undefined && input.fillMs < 2000)) {
      throw new HttpsError("invalid-argument", GENERIC_FAILURE, { code: "REJECTED" });
    }
    await consumeRateLimit("partner:ip", clientIpHash(request), 5, 3600);
    await consumeRateLimit("partner:mobile", input.mobile, 3, 3600);

    const vehicleName = input.vehicleId ? (getVehicleCategory(input.vehicleId)?.name ?? null) : null;
    const batch = db.batch();
    batch.create(db.collection("partner_applications").doc(), {
      name: input.name,
      email: input.email,
      mobile: input.mobile,
      experienceYears: Number(input.experienceYears),
      licenseNumber: input.licenseNumber,
      vehicleId: input.vehicleId || null,
      vehicleName,
      manufactureYear: input.manufactureYear ? Number(input.manufactureYear) : null,
      consentAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    });
    // Read-only staff can see notifications, so the licence number and contact details stay out of it.
    batch.create(db.collection("notifications").doc(), {
      type: "partner_application",
      audience: "admin",
      channel: "dashboard",
      to: null,
      bookingId: null,
      reference: null,
      title: `Vehicle attachment request from ${input.name}`,
      body: `${vehicleName ?? "Vehicle type not given"} · ${input.experienceYears} years of experience`,
      status: "sent",
      read: false,
      attempts: 0,
      createdAt: FieldValue.serverTimestamp(),
    });
    await batch.commit();
    return { ok: true };
  } catch (err) {
    throw toSafeError(err, "submitPartnerApplication");
  }
});
