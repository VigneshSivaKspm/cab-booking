import { beforeAll, describe, expect, it } from "vitest";
import { PICKUP_CITIES, UNAUTHORIZED_CITY_MESSAGE, VEHICLE_IDS } from "../../shared";
import { adminDb, bookingPayload, callFn, clearFirestore, warmUpFunctions, futureParts, nextMobile, waitFor } from "./helpers";

beforeAll(async () => {
  await warmUpFunctions();
  await clearFirestore();
}, 420_000);

describe("createBooking (server-side)", () => {
  it("accepts a valid booking, derives names server-side, and starts as pending", async () => {
    const payload = bookingPayload({ fullName: "  Priya   Raman ", pickupCityId: "coimbatore", vehicleId: "volvo-bus" });
    const res = await callFn("createBooking", payload);
    expect(res.ok).toBe(true);
    const r = res.result!;
    expect(r.reference).toMatch(/^CAB-\d{8}-[A-HJ-NP-Z2-9]{6}$/);
    expect(r.status).toBe("pending");
    expect(r.duplicate).toBe(false);
    expect(r.accessToken.length).toBeGreaterThan(30);

    const snap = await adminDb.collection("bookings").where("reference", "==", r.reference).get();
    expect(snap.size).toBe(1);
    const b = snap.docs[0]!.data();
    expect(b).toMatchObject({
      fullName: "Priya Raman",
      pickupCityId: "coimbatore",
      pickupCityName: "Coimbatore",
      vehicleName: "Volvo Bus",
      status: "pending",
      currency: "INR",
      quotationAmount: null,
      source: "website",
      timezone: "Asia/Kolkata",
    });
    expect(b.mobile).toMatch(/^\+91[6-9]\d{9}$/);
    expect(b.statusHistory).toHaveLength(1);
    expect(b.pickupAt.toDate().toISOString()).toMatch(/T04:00:00\.000Z$/); // 09:30 IST
  });

  it("creates an admin dashboard notification without blocking submission", async () => {
    const res = await callFn("createBooking", bookingPayload());
    const ref = res.result!.reference;
    const n = await waitFor(async () => {
      const s = await adminDb.collection("notifications").where("reference", "==", ref).where("channel", "==", "dashboard").get();
      return s.empty ? undefined : s.docs[0]!.data();
    });
    expect(n.type).toBe("admin_new_booking");
    expect(n.status).toBe("sent");
  });

  it("accepts all 35 approved pickup cities", async () => {
    for (const city of PICKUP_CITIES) {
      const res = await callFn("createBooking", bookingPayload({ pickupCityId: city.id, dropLocation: `Drop for ${city.name}` }));
      expect(res.ok, `${city.name}: ${res.error?.message}`).toBe(true);
      const b = (await adminDb.collection("bookings").where("reference", "==", res.result!.reference).get()).docs[0]!.data();
      expect(b.pickupCityName).toBe(city.name);
    }
  });

  it.each(["bengaluru", "mumbai", "other", "all", "Madurai", "", "chennai ", "../chennai", "__proto__"])(
    "rejects injected pickup city %j with the mandated message and stores nothing",
    async (city) => {
      const payload = bookingPayload({ pickupCityId: city });
      const res = await callFn("createBooking", payload);
      expect(res.ok).toBe(false);
      expect(res.error?.status).toBe("INVALID_ARGUMENT");
      if (city !== "") expect(res.error?.message).toBe(UNAUTHORIZED_CITY_MESSAGE);
      expect(res.error?.details?.code ?? "UNAUTHORIZED_PICKUP_CITY").toMatch(/UNAUTHORIZED_PICKUP_CITY|VALIDATION_FAILED/);
      const found = await adminDb.collection("bookings").where("mobile", "==", `+91${payload.mobile}`).get();
      expect(found.empty).toBe(true);
    },
  );

  it("rejects a client-supplied city display name / extra fields (mass assignment)", async () => {
    const res = await callFn("createBooking", bookingPayload({ pickupCityName: "Bengaluru", status: "confirmed" }));
    expect(res.ok).toBe(false);
  });

  it("does not restrict drop locations", async () => {
    for (const drop of ["Bengaluru Airport", "Tirupati Balaji Temple", "Hotel Taj, MG Road, Kochi 682016", "Goa"]) {
      const res = await callFn("createBooking", bookingPayload({ dropLocation: drop }));
      expect(res.ok, drop).toBe(true);
    }
  });

  it.each(VEHICLE_IDS)("accepts vehicle %s", async (vehicleId) => {
    expect((await callFn("createBooking", bookingPayload({ vehicleId }))).ok).toBe(true);
  });

  it.each(["tesla", "", "Innova Crysta", "bus"])("rejects invalid vehicle %j", async (vehicleId) => {
    expect((await callFn("createBooking", bookingPayload({ vehicleId }))).ok).toBe(false);
  });

  it.each(["12345", "5555555555", "+14155552671", "abcdefghij", ""])("rejects invalid mobile %j", async (mobile) => {
    const res = await callFn("createBooking", bookingPayload({ mobile }));
    expect(res.ok).toBe(false);
    expect(res.error?.status).toBe("INVALID_ARGUMENT");
  });

  it("rejects past dates and past times today (IST)", async () => {
    expect((await callFn("createBooking", bookingPayload({ pickupDate: "2020-01-01" }))).ok).toBe(false);
    const istNow = new Date(Date.now() + 5.5 * 3600_000);
    const today = istNow.toISOString().slice(0, 10);
    const earlier = new Date(istNow.getTime() - 3600_000).toISOString().slice(11, 16);
    // only meaningful when "an hour ago" is still today in IST
    if (new Date(istNow.getTime() - 3600_000).toISOString().slice(0, 10) === today) {
      const res = await callFn("createBooking", bookingPayload({ pickupDate: today, pickupTime: earlier }));
      expect(res.ok).toBe(false);
    }
  });

  it("requires terms acknowledgement and rejects bots (honeypot / too-fast)", async () => {
    expect((await callFn("createBooking", bookingPayload({ acceptedTerms: false }))).ok).toBe(false);
    expect((await callFn("createBooking", bookingPayload({ website: "http://spam.example" }))).ok).toBe(false);
    expect((await callFn("createBooking", bookingPayload({ fillMs: 300 }))).ok).toBe(false);
    expect((await callFn("createBooking", bookingPayload({ fillMs: 15000 }))).ok).toBe(true);
  });

  it("is idempotent: the same key never creates a second booking", async () => {
    const payload = bookingPayload();
    const [a, b] = await Promise.all([callFn("createBooking", payload), callFn("createBooking", payload)]);
    const c = await callFn("createBooking", payload);
    const refs = new Set([a, b, c].filter((r) => r.ok).map((r) => r.result!.reference));
    expect(refs.size).toBe(1);
    const found = await adminDb.collection("bookings").where("mobile", "==", `+91${payload.mobile}`).get();
    expect(found.size).toBe(1);
    expect(c.result!.duplicate).toBe(true);
  });

  it("blocks a re-submission with identical trip details under a new key", async () => {
    const payload = bookingPayload();
    expect((await callFn("createBooking", payload)).ok).toBe(true);
    const again = await callFn("createBooking", { ...payload, idempotencyKey: "different-key-1234567890" });
    expect(again.ok).toBe(false);
    expect(again.error?.status).toBe("ALREADY_EXISTS");
  });

  it("generates unique references", async () => {
    const refs = new Set<string>();
    for (let i = 0; i < 12; i++) refs.add((await callFn("createBooking", bookingPayload())).result!.reference);
    expect(refs.size).toBe(12);
  });

  it("rate-limits repeated submissions from one IP", async () => {
    const ip = "203.0.113.77";
    const results = [];
    for (let i = 0; i < 10; i++) results.push(await callFn("createBooking", bookingPayload(), undefined, ip));
    expect(results.slice(0, 8).every((r) => r.ok)).toBe(true);
    expect(results.slice(8).some((r) => r.error?.status === "RESOURCE_EXHAUSTED")).toBe(true);
  });

  it("rate-limits repeated submissions for one mobile", async () => {
    const mobile = nextMobile();
    const out = [];
    for (let i = 0; i < 7; i++) out.push(await callFn("createBooking", bookingPayload({ mobile, dropLocation: `Place ${i}`, ...futureParts(10 + i) })));
    expect(out.some((r) => r.error?.status === "RESOURCE_EXHAUSTED")).toBe(true);
  });
});

describe("booking tracking access", () => {
  it("returns a customer-safe view with the creation token and nothing for wrong tokens", async () => {
    const created = (await callFn("createBooking", bookingPayload())).result!;
    const view = await callFn("getBookingByToken", { reference: created.reference, token: created.accessToken });
    expect(view.ok).toBe(true);
    expect(view.result.reference).toBe(created.reference);
    expect(view.result.mobileMasked).toContain("•");
    expect(JSON.stringify(view.result)).not.toMatch(/internalNotes|idempot|uid/i);

    const wrong = await callFn("getBookingByToken", { reference: created.reference, token: "x".repeat(43) });
    expect(wrong.ok).toBe(false);
    expect(wrong.error?.status).toBe("PERMISSION_DENIED");

    const other = (await callFn("createBooking", bookingPayload())).result!;
    const cross = await callFn("getBookingByToken", { reference: other.reference, token: created.accessToken });
    expect(cross.ok).toBe(false);
  });

  it("does not reveal whether a reference exists (identical errors)", async () => {
    const a = await callFn("getBookingByToken", { reference: "CAB-20261212-AAAAAA", token: "y".repeat(43) });
    const created = (await callFn("createBooking", bookingPayload())).result!;
    const b = await callFn("getBookingByToken", { reference: created.reference, token: "y".repeat(43) });
    expect(a.error?.message).toBe(b.error?.message);
    expect(a.error?.status).toBe(b.error?.status);
  });

  it("says OTP is unavailable when SMS is not configured, regardless of the data", async () => {
    const created = (await callFn("createBooking", bookingPayload())).result!;
    const real = await callFn("requestTrackingOtp", { reference: created.reference, mobile: "9876543210" });
    const fake = await callFn("requestTrackingOtp", { reference: "CAB-20261212-ZZZZZZ", mobile: "9876543210" });
    expect(real.result).toEqual({ otpAvailable: false });
    expect(fake.result).toEqual({ otpAvailable: false });
  });

  it("rejects OTP verification with no issued code", async () => {
    const created = (await callFn("createBooking", bookingPayload())).result!;
    const res = await callFn("verifyTrackingOtp", { reference: created.reference, mobile: "9876543210", otp: "123456" });
    expect(res.ok).toBe(false);
    expect(res.error?.status).toBe("PERMISSION_DENIED");
  });
});

describe("vehicle attachment applications", () => {
  const application = (over: Record<string, unknown> = {}) => ({
    name: "Kumar R",
    email: "kumar@example.test",
    mobile: nextMobile(),
    experienceYears: "8",
    licenseNumber: "tn09 20150012345",
    vehicleId: "innova-crysta",
    manufactureYear: "",
    consent: true,
    ...over,
  });

  it("stores a valid application and keeps the licence number out of the notification", async () => {
    expect((await callFn("submitPartnerApplication", application())).ok).toBe(true);
    const saved = (await adminDb.collection("partner_applications").get()).docs.map((d) => d.data()).find((d) => d.name === "Kumar R")!;
    expect(saved).toMatchObject({ licenseNumber: "TN09 20150012345", experienceYears: 8, vehicleName: "Innova Crysta", manufactureYear: null });
    const notes = (await adminDb.collection("notifications").where("type", "==", "partner_application").get()).docs.map((d) => d.data());
    expect(notes).toHaveLength(1);
    expect(JSON.stringify(notes)).not.toContain("20150012345");
  });

  it("rejects invalid, unconsented, unexpected and bot submissions", async () => {
    const bad = [{ email: "nope" }, { mobile: "123" }, { licenseNumber: "abc" }, { experienceYears: "99" }, { vehicleId: "tractor" }, { consent: false }, { status: "approved" }, { website: "x" }];
    for (const over of bad) {
      expect((await callFn("submitPartnerApplication", application(over))).ok, JSON.stringify(over)).toBe(false);
    }
  });
});

describe("contact enquiries", () => {
  it("stores a valid enquiry and rejects junk", async () => {
    expect((await callFn("submitEnquiry", { name: "Meena S", mobile: nextMobile(), message: "Need a bus for a wedding in March" })).ok).toBe(true);
    expect((await callFn("submitEnquiry", { name: "Meena S", mobile: "123", message: "hello there" })).ok).toBe(false);
    expect((await callFn("submitEnquiry", { name: "Bot", mobile: nextMobile(), message: "spam spam", website: "x" })).ok).toBe(false);
  });
});
