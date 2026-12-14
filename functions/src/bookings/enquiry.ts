import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { enquirySchema } from "../shared";
import { db } from "../lib/admin";
import { callableBase, clientIpHash, GENERIC_FAILURE, parseOrThrow, toSafeError } from "../lib/http";
import { consumeRateLimit } from "../lib/rateLimit";

/** Contact-page enquiry. Stored for staff; rate-limited and honeypot-protected. */
export const submitEnquiry = onCall(callableBase, async (request) => {
  try {
    const input = parseOrThrow(enquirySchema, request.data);
    if ((input.website ?? "") !== "" || (input.fillMs !== undefined && input.fillMs < 2000)) {
      throw new HttpsError("invalid-argument", GENERIC_FAILURE, { code: "REJECTED" });
    }
    await consumeRateLimit("enquiry:ip", clientIpHash(request), 5, 3600);
    await consumeRateLimit("enquiry:mobile", input.mobile, 3, 3600);

    const ref = db.collection("contact_enquiries").doc();
    await ref.create({
      name: input.name,
      mobile: input.mobile,
      message: input.message,
      status: "new",
      createdAt: FieldValue.serverTimestamp(),
    });
    await db.collection("notifications").doc().create({
      type: "enquiry",
      audience: "admin",
      channel: "dashboard",
      to: null,
      bookingId: null,
      reference: null,
      title: `New enquiry from ${input.name}`,
      body: input.message.slice(0, 200),
      status: "sent",
      read: false,
      attempts: 0,
      createdAt: FieldValue.serverTimestamp(),
    });
    return { ok: true };
  } catch (err) {
    throw toSafeError(err, "submitEnquiry");
  }
});
