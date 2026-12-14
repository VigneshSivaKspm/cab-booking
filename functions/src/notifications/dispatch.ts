import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { formatIstDateTime, STATUS_LABELS } from "../shared";
import { db } from "../lib/admin";
import { sha256 } from "../lib/crypto";
import { getNotificationPrefs, NotificationPrefs } from "../lib/settings";
import { NotConfiguredError, sendEmail } from "./providers/email";
import { sendTemplateSms } from "./providers/sms";
import { sendWhatsappTemplate } from "./providers/whatsapp";

export type NotificationType =
  | "admin_new_booking"
  | "booking_received"
  | "quotation_provided"
  | "booking_confirmed"
  | "booking_cancelled"
  | "booking_rejected"
  | "pickup_reminder";

export type NotificationChannel = "dashboard" | "email" | "sms" | "whatsapp";

/** pending → sent (accepted by provider) | failed | skipped (channel not configured / disabled). "delivered" is reserved for provider delivery receipts. */
export type NotificationStatus = "pending" | "sent" | "delivered" | "failed" | "skipped";

interface BookingLike {
  reference: string;
  fullName: string;
  mobile: string;
  pickupCityName: string;
  dropLocation: string;
  vehicleName: string;
  pickupAt: Timestamp;
  status: keyof typeof STATUS_LABELS;
  quotationAmount?: number | null;
}

interface Built {
  subject: string;
  text: string;
  /** Ordered variables for DLT SMS / WhatsApp body templates */
  vars: string[];
}

/**
 * Template variable order (must match the approved DLT / WhatsApp templates):
 *  admin_new_booking : reference, customer name, pickup city, pickup date-time
 *  booking_received  : customer name, reference
 *  quotation_provided: customer name, reference, quotation amount (INR)
 *  booking_confirmed : customer name, reference, pickup date-time
 *  booking_cancelled : customer name, reference
 *  booking_rejected  : customer name, reference
 *  pickup_reminder   : customer name, reference, pickup date-time, pickup city
 */
export function buildMessage(type: NotificationType, b: BookingLike): Built {
  const when = formatIstDateTime(b.pickupAt.toDate());
  const amount = typeof b.quotationAmount === "number" ? `INR ${b.quotationAmount.toLocaleString("en-IN")}` : "";
  switch (type) {
    case "admin_new_booking":
      return {
        subject: `New booking request ${b.reference}`,
        text: `New booking request ${b.reference}\nCustomer: ${b.fullName} (${b.mobile})\nPickup: ${b.pickupCityName}\nDrop: ${b.dropLocation}\nWhen: ${when}\nVehicle: ${b.vehicleName}`,
        vars: [b.reference, b.fullName, b.pickupCityName, when],
      };
    case "booking_received":
      return {
        subject: `We received your booking request ${b.reference}`,
        text: `Hello ${b.fullName}, we have received your booking request ${b.reference}. This is not yet a confirmed reservation — our team will contact you regarding availability and pricing.`,
        vars: [b.fullName, b.reference],
      };
    case "quotation_provided":
      return {
        subject: `Quotation for booking ${b.reference}`,
        text: `Hello ${b.fullName}, a quotation of ${amount} has been provided for booking ${b.reference}. Please contact us to confirm your reservation.`,
        vars: [b.fullName, b.reference, amount],
      };
    case "booking_confirmed":
      return {
        subject: `Booking ${b.reference} confirmed`,
        text: `Hello ${b.fullName}, your booking ${b.reference} is confirmed for ${when} from ${b.pickupCityName}.`,
        vars: [b.fullName, b.reference, when],
      };
    case "booking_cancelled":
      return {
        subject: `Booking ${b.reference} cancelled`,
        text: `Hello ${b.fullName}, your booking ${b.reference} has been cancelled. Please contact us if you need assistance.`,
        vars: [b.fullName, b.reference],
      };
    case "booking_rejected":
      return {
        subject: `Update on booking request ${b.reference}`,
        text: `Hello ${b.fullName}, we are unable to take up booking request ${b.reference}. Please contact us for alternatives.`,
        vars: [b.fullName, b.reference],
      };
    case "pickup_reminder":
      return {
        subject: `Pickup reminder for ${b.reference}`,
        text: `Hello ${b.fullName}, a reminder that your pickup for booking ${b.reference} is on ${when} from ${b.pickupCityName}.`,
        vars: [b.fullName, b.reference, when, b.pickupCityName],
      };
  }
}

interface DispatchTarget {
  audience: "admin" | "customer";
  channel: NotificationChannel;
  to: string;
}

/**
 * Record a notification and attempt delivery. NEVER throws: failures are
 * stored on the notification record so booking flows are not affected.
 * A deterministic document id makes retried trigger events idempotent.
 */
async function deliver(
  type: NotificationType,
  bookingId: string,
  b: BookingLike,
  target: DispatchTarget,
  prefs: NotificationPrefs,
  variant = "",
) {
  const id = sha256(`${bookingId}|${type}|${variant}|${target.channel}|${target.to}`).slice(0, 40);
  const ref = db.collection("notifications").doc(id);
  const message = buildMessage(type, b);

  try {
    await ref.create({
      type,
      audience: target.audience,
      channel: target.channel,
      to: target.channel === "dashboard" ? null : target.to,
      bookingId,
      reference: b.reference,
      title: message.subject,
      body: target.channel === "dashboard" ? message.text : null,
      status: "pending" satisfies NotificationStatus,
      read: false,
      attempts: 0,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch {
    return; // already exists (duplicate trigger delivery) → idempotent no-op
  }

  if (target.channel === "dashboard") {
    await ref.update({ status: "sent", sentAt: FieldValue.serverTimestamp() });
    return;
  }

  try {
    let providerId = "";
    if (target.channel === "email") {
      ({ providerId } = await sendEmail({ from: prefs.emailFrom, to: target.to, subject: message.subject, text: message.text }));
    } else if (target.channel === "sms") {
      ({ providerId } = await sendTemplateSms({
        mobileE164: target.to,
        templateId: prefs.smsTemplates[type] ?? "",
        variables: message.vars,
      }));
    } else {
      ({ providerId } = await sendWhatsappTemplate({
        phoneNumberId: prefs.whatsappPhoneNumberId,
        toE164: target.to,
        templateName: prefs.whatsappTemplates[type] ?? "",
        language: prefs.whatsappLanguage,
        bodyParams: message.vars,
      }));
    }
    await ref.update({ status: "sent", providerId, attempts: 1, sentAt: FieldValue.serverTimestamp() });
  } catch (err) {
    const skipped = err instanceof NotConfiguredError;
    await ref
      .update({
        status: skipped ? "skipped" : "failed",
        attempts: 1,
        error: skipped ? err.message : "Provider request failed",
        updatedAt: FieldValue.serverTimestamp(),
      })
      .catch(() => undefined);
    if (!skipped) console.error(`[notify:${target.channel}:${type}] failed`, err instanceof Error ? err.message : err);
  }
}

export async function notifyAdmins(type: NotificationType, bookingId: string, b: BookingLike) {
  const prefs = await getNotificationPrefs();
  const jobs: Promise<void>[] = [deliver(type, bookingId, b, { audience: "admin", channel: "dashboard", to: "dashboard" }, prefs)];
  if (prefs.channels.adminEmail) {
    for (const to of prefs.adminEmails) jobs.push(deliver(type, bookingId, b, { audience: "admin", channel: "email", to }, prefs));
  }
  if (prefs.channels.adminSms) {
    for (const to of prefs.adminMobiles) jobs.push(deliver(type, bookingId, b, { audience: "admin", channel: "sms", to }, prefs));
  }
  if (prefs.channels.adminWhatsapp) {
    for (const to of prefs.adminMobiles) jobs.push(deliver(type, bookingId, b, { audience: "admin", channel: "whatsapp", to }, prefs));
  }
  await Promise.all(jobs);
}

export async function notifyCustomer(type: NotificationType, bookingId: string, b: BookingLike, variant = "") {
  const prefs = await getNotificationPrefs();
  const jobs: Promise<void>[] = [];
  if (prefs.channels.customerSms) jobs.push(deliver(type, bookingId, b, { audience: "customer", channel: "sms", to: b.mobile }, prefs, variant));
  if (prefs.channels.customerWhatsapp) jobs.push(deliver(type, bookingId, b, { audience: "customer", channel: "whatsapp", to: b.mobile }, prefs, variant));
  await Promise.all(jobs);
}
