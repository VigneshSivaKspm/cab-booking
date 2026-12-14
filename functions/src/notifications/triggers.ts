import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "../lib/admin";
import { getNotificationPrefs } from "../lib/settings";
import { notifyAdmins, notifyCustomer, NotificationType } from "./dispatch";
import { SMTP_URL } from "./providers/email";
import { MSG91_AUTH_KEY } from "./providers/sms";
import { WHATSAPP_TOKEN } from "./providers/whatsapp";

const secrets = [SMTP_URL, MSG91_AUTH_KEY, WHATSAPP_TOKEN];
const region = "asia-south1";

/** New booking → admin alert + customer acknowledgment. Runs after the booking is saved, so a provider outage can never block submission. */
export const onBookingCreated = onDocumentCreated(
  { document: "bookings/{bookingId}", region, secrets },
  async (event) => {
    const data = event.data?.data();
    if (!data) return;
    const bookingId = event.params.bookingId;
    await Promise.allSettled([
      notifyAdmins("admin_new_booking", bookingId, data as never),
      notifyCustomer("booking_received", bookingId, data as never),
    ]);
  },
);

const STATUS_NOTIFICATIONS: Partial<Record<string, NotificationType>> = {
  quotation_provided: "quotation_provided",
  confirmed: "booking_confirmed",
  cancelled: "booking_cancelled",
  rejected: "booking_rejected",
};

export const onBookingUpdated = onDocumentUpdated(
  { document: "bookings/{bookingId}", region, secrets },
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;
    const type = STATUS_NOTIFICATIONS[after.status as string];
    const quoteChanged = after.status === "quotation_provided" && before.quotationAmount !== after.quotationAmount;
    if (!type || (before.status === after.status && !quoteChanged)) return;
    // A re-quote is a new message, so it gets its own dedupe variant
    const variant = quoteChanged ? `q${after.quotationAmount}` : "";
    await notifyCustomer(type, event.params.bookingId, after as never, variant).catch((e) => console.error("[onBookingUpdated]", e?.message));
  },
);

/** Hourly: remind customers of confirmed pickups in the next 24 hours (if enabled). */
export const sendPickupReminders = onSchedule(
  { schedule: "every 60 minutes", region, timeZone: "Asia/Kolkata", secrets },
  async () => {
    const prefs = await getNotificationPrefs();
    if (!prefs.remindersEnabled) return;
    const now = Timestamp.now();
    const horizon = Timestamp.fromMillis(now.toMillis() + 24 * 3600 * 1000);
    const snap = await db
      .collection("bookings")
      .where("status", "==", "confirmed")
      .where("pickupAt", ">", now)
      .where("pickupAt", "<=", horizon)
      .limit(200)
      .get();
    for (const doc of snap.docs) {
      if (doc.data().reminderSentAt) continue;
      await notifyCustomer("pickup_reminder", doc.id, doc.data() as never);
      await doc.ref.update({ reminderSentAt: Timestamp.now() });
    }
  },
);
