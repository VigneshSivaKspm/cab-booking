/**
 * Provider failure handling, run against the Firestore emulator. The providers are
 * replaced with stubs, so nothing is ever sent to a real service.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase-admin/firestore";

process.env.GCLOUD_PROJECT = "demo-cab-booking";

vi.mock("../../functions/src/notifications/providers/email", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../functions/src/notifications/providers/email")>();
  return {
    ...real,
    sendEmail: vi.fn(async () => {
      throw new Error("connect ECONNREFUSED smtp-secret-host:465");
    }),
  };
});
vi.mock("../../functions/src/notifications/providers/sms", async () => {
  const { NotConfiguredError } = await import("../../functions/src/notifications/providers/email");
  return {
    sendTemplateSms: vi.fn(async () => {
      throw new NotConfiguredError("SMS is not configured");
    }),
  };
});

const { notifyAdmins } = await import("../../functions/src/notifications/dispatch");
const { db } = await import("../../functions/src/lib/admin");

const bookingId = `notify-test-${Date.now()}`;
const prefsDoc = db.doc("business_settings/private");

beforeAll(async () => {
  await prefsDoc.set({
    notifications: {
      adminEmails: ["ops@example.test"],
      adminMobiles: ["+919800000001"],
      channels: { adminEmail: true, adminSms: true, adminWhatsapp: false },
    },
  });
});
afterAll(async () => {
  await prefsDoc.delete();
});

describe("notification provider failure", () => {
  it("records failed / skipped without throwing, and never reports a false delivery", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(
      notifyAdmins("admin_new_booking", bookingId, {
        reference: "CAB-20261212-TEST01",
        fullName: "Test Traveller",
        mobile: "+919812345678",
        pickupCityName: "Madurai",
        dropLocation: "Rameswaram",
        vehicleName: "Innova Crysta",
        pickupAt: Timestamp.fromMillis(Date.now() + 86_400_000),
        status: "pending",
      }),
    ).resolves.toBeUndefined();

    const snap = await db.collection("notifications").where("bookingId", "==", bookingId).get();
    const byChannel = Object.fromEntries(snap.docs.map((d) => [d.data().channel, d.data()]));
    expect(byChannel.dashboard!.status).toBe("sent");
    expect(byChannel.email!.status).toBe("failed");
    expect(byChannel.sms!.status).toBe("skipped");
    // Internal error text (hosts, credentials) is never stored on the record.
    expect(byChannel.email!.error).toBe("Provider request failed");
  });
});
