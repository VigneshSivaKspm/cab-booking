import { beforeAll, describe, expect, it } from "vitest";
import { UNAUTHORIZED_CITY_MESSAGE } from "../../shared";
import { adminDb, bookingPayload, callFn, clearFirestore, warmUpFunctions, createStaff, futureParts, nextMobile } from "./helpers";

let owner: Awaited<ReturnType<typeof createStaff>>;
let admin: Awaited<ReturnType<typeof createStaff>>;
let viewer: Awaited<ReturnType<typeof createStaff>>;
let disabled: Awaited<ReturnType<typeof createStaff>>;

async function newBooking() {
  const res = await callFn("createBooking", bookingPayload());
  const snap = (await adminDb.collection("bookings").where("reference", "==", res.result!.reference).get()).docs[0]!;
  return { id: snap.id, reference: res.result!.reference as string };
}

beforeAll(async () => {
  await warmUpFunctions();
  await clearFirestore();
  [owner, admin, viewer, disabled] = await Promise.all([
    createStaff("owner"),
    createStaff("admin"),
    createStaff("viewer"),
    createStaff("admin", { disabled: true }),
  ]);
});

describe("admin authentication & roles", () => {
  it("rejects anonymous callers on every admin function", async () => {
    const { id } = await newBooking();
    for (const [fn, data] of [
      ["adminChangeStatus", { bookingId: id, to: "under_review" }],
      ["adminSetQuotation", { bookingId: id, amount: 1000 }],
      ["adminAddNote", { bookingId: id, note: "hi" }],
      ["adminUpdateBooking", { bookingId: id, changes: { fullName: "X Y" } }],
      ["adminCreateBooking", {}],
      ["adminDashboardStats", {}],
      ["adminUpdateVehicle", {}],
      ["adminUpdateSettings", {}],
    ] as const) {
      const r = await callFn(fn, data);
      expect(r.error?.status, fn).toBe("UNAUTHENTICATED");
    }
  });

  it("viewers can read stats but cannot modify anything", async () => {
    const { id } = await newBooking();
    expect((await callFn("adminDashboardStats", {}, viewer.token)).ok).toBe(true);
    for (const [fn, data] of [
      ["adminChangeStatus", { bookingId: id, to: "under_review" }],
      ["adminSetQuotation", { bookingId: id, amount: 1000 }],
      ["adminAddNote", { bookingId: id, note: "hi" }],
    ] as const) {
      expect((await callFn(fn, data, viewer.token)).error?.status, fn).toBe("PERMISSION_DENIED");
    }
  });

  it("a disabled administrator is locked out even with a valid token", async () => {
    const r = await callFn("adminDashboardStats", {}, disabled.token);
    expect(r.error?.status).toBe("PERMISSION_DENIED");
  });

  it("only the owner can change business settings", async () => {
    expect((await callFn("adminUpdateSettings", { public: {} }, admin.token)).error?.status).toBe("PERMISSION_DENIED");
    expect((await callFn("adminUpdateSettings", { public: {} }, viewer.token)).error?.status).toBe("PERMISSION_DENIED");
  });
});

describe("booking workflow & status transitions", () => {
  it("runs the full happy path with history and audit trail", async () => {
    const { id, reference } = await newBooking();
    expect((await callFn("adminChangeStatus", { bookingId: id, to: "under_review" }, admin.token)).ok).toBe(true);
    // cannot confirm without a quotation
    const noQuote = await callFn("adminChangeStatus", { bookingId: id, to: "confirmed" }, admin.token);
    expect(noQuote.error?.status).toBe("FAILED_PRECONDITION");
    expect((await callFn("adminSetQuotation", { bookingId: id, amount: 18500.5, customerNote: "Includes tolls" }, admin.token)).ok).toBe(true);
    expect((await callFn("adminChangeStatus", { bookingId: id, to: "confirmed" }, admin.token)).ok).toBe(true);
    expect((await callFn("adminChangeStatus", { bookingId: id, to: "completed" }, admin.token)).ok).toBe(true);

    const b = (await adminDb.collection("bookings").doc(id).get()).data()!;
    expect(b.status).toBe("completed");
    expect(b.quotationAmount).toBe(18500.5);
    expect(b.statusHistory.map((h: any) => h.status)).toEqual(["pending", "under_review", "quotation_provided", "confirmed", "completed"]);
    const audit = await adminDb.collection("audit_logs").where("reference", "==", reference).get();
    expect(audit.docs.map((d) => d.data().action).sort()).toEqual(
      ["booking.quotation", "booking.status.completed", "booking.status.confirmed", "booking.status.under_review"].sort(),
    );
  });

  it("blocks invalid transitions (e.g. completing a rejected booking)", async () => {
    const { id } = await newBooking();
    expect((await callFn("adminChangeStatus", { bookingId: id, to: "rejected" }, admin.token)).error?.message).toMatch(/reason/i);
    expect((await callFn("adminChangeStatus", { bookingId: id, to: "rejected", reason: "No vehicle available" }, admin.token)).ok).toBe(true);
    for (const to of ["completed", "confirmed", "under_review", "cancelled"]) {
      const r = await callFn("adminChangeStatus", { bookingId: id, to, reason: "Trying an invalid change" }, admin.token);
      expect(r.error?.status, to).toBe("FAILED_PRECONDITION");
    }
    const { id: id2 } = await newBooking();
    expect((await callFn("adminChangeStatus", { bookingId: id2, to: "completed" }, admin.token)).error?.status).toBe("FAILED_PRECONDITION");
  });

  it("requires a reason to cancel, and allows quotation revision", async () => {
    const { id } = await newBooking();
    await callFn("adminSetQuotation", { bookingId: id, amount: 5000 }, admin.token);
    expect((await callFn("adminSetQuotation", { bookingId: id, amount: 6000 }, admin.token)).ok).toBe(true);
    expect((await adminDb.collection("bookings").doc(id).get()).data()!.quotationAmount).toBe(6000);
    expect((await callFn("adminChangeStatus", { bookingId: id, to: "cancelled" }, admin.token)).ok).toBe(false);
    expect((await callFn("adminChangeStatus", { bookingId: id, to: "cancelled", reason: "Customer changed plan" }, admin.token)).ok).toBe(true);
  });

  it.each([0, -5, "abc", 1e12])("rejects invalid quotation %j", async (amount) => {
    const { id } = await newBooking();
    expect((await callFn("adminSetQuotation", { bookingId: id, amount }, admin.token)).ok).toBe(false);
  });

  it("adds internal notes that are never exposed to customers", async () => {
    const created = (await callFn("createBooking", bookingPayload())).result!;
    const snap = (await adminDb.collection("bookings").where("reference", "==", created.reference).get()).docs[0]!;
    expect((await callFn("adminAddNote", { bookingId: snap.id, note: "VIP customer - call before 9am" }, admin.token)).ok).toBe(true);
    const view = await callFn("getBookingByToken", { reference: created.reference, token: created.accessToken });
    expect(JSON.stringify(view.result)).not.toContain("VIP");
  });
});

describe("pickup-city whitelist is enforced for admins too", () => {
  const adminBooking = (o: Record<string, unknown> = {}) => ({
    fullName: "Walk In",
    mobile: nextMobile(),
    pickupCityId: "salem",
    dropLocation: "Bengaluru",
    ...futureParts(),
    vehicleId: "swift-etios",
    source: "phone",
    ...o,
  });

  it("creates a manual booking for an approved city", async () => {
    const r = await callFn("adminCreateBooking", adminBooking(), admin.token);
    expect(r.ok).toBe(true);
    const b = (await adminDb.collection("bookings").doc(r.result.id).get()).data()!;
    expect(b.source).toBe("phone");
    expect(b.pickupCityName).toBe("Salem");
  });

  it("rejects a manual booking for an unapproved city", async () => {
    const r = await callFn("adminCreateBooking", adminBooking({ pickupCityId: "bengaluru" }), admin.token);
    expect(r.ok).toBe(false);
    expect(r.error?.message).toBe(UNAUTHORIZED_CITY_MESSAGE);
  });

  it("rejects editing a booking to an unapproved city, and leaves it untouched", async () => {
    const { id } = await newBooking();
    const r = await callFn("adminUpdateBooking", { bookingId: id, changes: { pickupCityId: "bengaluru" } }, admin.token);
    expect(r.ok).toBe(false);
    expect(r.error?.message).toBe(UNAUTHORIZED_CITY_MESSAGE);
    expect((await adminDb.collection("bookings").doc(id).get()).data()!.pickupCityId).toBe("madurai");
  });

  it("edits to an approved city and derives the display name server-side", async () => {
    const { id } = await newBooking();
    expect((await callFn("adminUpdateBooking", { bookingId: id, changes: { pickupCityId: "ooty", vehicleId: "force-urbania" } }, admin.token)).ok).toBe(true);
    const b = (await adminDb.collection("bookings").doc(id).get()).data()!;
    expect(b).toMatchObject({ pickupCityId: "ooty", pickupCityName: "Ooty", vehicleName: "Force Urbania" });
    const audit = await adminDb.collection("audit_logs").where("bookingId", "==", id).where("action", "==", "booking.update").get();
    expect(audit.size).toBe(1);
  });

  it("refuses to smuggle pickup cities through business settings", async () => {
    const r = await callFn("adminUpdateSettings", { public: { pickupCities: ["Bengaluru"] } }, owner.token);
    expect(r.ok).toBe(false);
    const r2 = await callFn("adminUpdateSettings", { pickupCities: ["Bengaluru"] }, owner.token);
    expect(r2.ok).toBe(false);
    const r3 = await callFn("adminUpdateVehicle", { vehicleId: "force-urbania", pickupCities: ["x"] }, admin.token);
    expect(r3.ok).toBe(false);
  });

  it("does not allow editing closed bookings", async () => {
    const { id } = await newBooking();
    await callFn("adminChangeStatus", { bookingId: id, to: "cancelled", reason: "test cancellation" }, admin.token);
    const r = await callFn("adminUpdateBooking", { bookingId: id, changes: { fullName: "New Name" } }, admin.token);
    expect(r.error?.status).toBe("FAILED_PRECONDITION");
  });
});

describe("fleet, settings and stats", () => {
  it("only approved vehicle categories can be configured", async () => {
    const base = { imageUrl: "", description: "Verified", seatingCapacity: 12, amenities: ["Air conditioning"], available: true, displayOrder: 1 };
    expect((await callFn("adminUpdateVehicle", { vehicleId: "force-urbania", ...base }, admin.token)).ok).toBe(true);
    expect((await callFn("adminUpdateVehicle", { vehicleId: "hummer", ...base }, admin.token)).ok).toBe(false);
    expect((await callFn("adminUpdateVehicle", { vehicleId: "force-urbania", ...base, imageUrl: "javascript:alert(1)" }, admin.token)).ok).toBe(false);
    const v = (await adminDb.collection("vehicles").doc("force-urbania").get()).data()!;
    expect(v).toMatchObject({ name: "Force Urbania", seatingCapacity: 12 });
  });

  it("owner can update settings; invalid values are rejected", async () => {
    const full = {
      companyName: "Test Travels", tagline: "", logoUrl: "",
      colors: { navy: "#0B132B", blue: "#2563EB", gold: "#F4B740", background: "#F8FAFC", text: "#111827", muted: "#64748B" },
      contact: { phone: "+914412345678", whatsapp: "", email: "hello@example.test", address: "", hours: "" },
      social: { facebook: "", instagram: "", youtube: "", x: "", linkedin: "" },
      seo: { siteTitle: "", siteDescription: "", ogImageUrl: "", siteUrl: "" },
      homepage: { heroHeadline: "", heroSubtext: "" },
      claims: [],
      legal: Object.fromEntries(["privacy", "terms", "cancellation", "quotation"].map((k) => [k, { content: "", approved: false }])),
      analytics: { ga4Id: "", gtmId: "", metaPixelId: "" },
    };
    expect((await callFn("adminUpdateSettings", { public: full }, owner.token)).ok).toBe(true);
    expect((await adminDb.doc("business_settings/public").get()).data()!.companyName).toBe("Test Travels");
    const bad = structuredClone(full);
    bad.colors.navy = "red";
    expect((await callFn("adminUpdateSettings", { public: bad }, owner.token)).ok).toBe(false);
    const badPhone = structuredClone(full);
    badPhone.contact.phone = "12345";
    expect((await callFn("adminUpdateSettings", { public: badPhone }, owner.token)).ok).toBe(false);
  });

  it("dashboard stats reflect real data", async () => {
    const r = await callFn("adminDashboardStats", {}, admin.token);
    expect(r.ok).toBe(true);
    const s = r.result;
    const actual = (await adminDb.collection("bookings").count().get()).data().count;
    expect(s.totals.total).toBe(actual);
    const sum = ["pending", "under_review", "quotation_provided", "confirmed", "completed", "cancelled", "rejected"].reduce((a, k) => a + s.totals[k], 0);
    expect(sum).toBe(actual);
    expect(s.monthly).toHaveLength(12);
    expect(s.recent.length).toBeGreaterThan(0);
    expect(s.byCity.every((c: any) => typeof c.name === "string")).toBe(true);
  });
});
