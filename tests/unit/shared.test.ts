import { describe, expect, it } from "vitest";
import {
  PICKUP_CITIES,
  PICKUP_CITY_IDS,
  UNAUTHORIZED_CITY_MESSAGE,
  VEHICLE_CATEGORIES,
  VEHICLE_IDS,
  canTransition,
  createAdminBookingSchema,
  createBookingRequestSchema,
  adminBookingEditSchema,
  isApprovedPickupCityId,
  istToUtc,
  normalizeIndianMobile,
  todayInIst,
  utcToIstParts,
  formatTimeString12h,
  formatDateStringIN,
  roleCan,
  STATUS_TRANSITIONS,
  BOOKING_STATUSES,
  bookingReferenceSchema,
  manufactureYears,
  partnerApplicationSchema,
} from "../../shared";

const APPROVED = [
  "Chennai","Kanchipuram","Vellore","Hosur","Krishnagiri","Dharmapuri","Tiruvannamalai","Villupuram",
  "Cuddalore","Puducherry","Salem","Namakkal","Tiruchengode","Gobichettipalayam","Erode","Karur",
  "Tiruppur","Coimbatore","Pollachi","Palani","Dindigul","Kodaikanal","Ooty","Trichy","Thanjavur",
  "Pudukkottai","Madurai","Tirunelveli","Thoothukudi","Tiruchendur","Rameswaram","Nagercoil",
  "Kanyakumari","Kumbakonam","Chidambaram",
];

const NOW = new Date("2026-12-12T06:00:00Z"); // 11:30 IST
const future = { pickupDate: "2026-12-20", pickupTime: "09:30" };

const valid = {
  fullName: "  Arun   Kumar S. ",
  mobile: "98765 43210",
  pickupCityId: "madurai",
  dropLocation: "Chennai International Airport (MAA), Terminal 1",
  ...future,
  vehicleId: "innova-crysta",
  acceptedTerms: true as const,
  idempotencyKey: "abcdefgh12345678",
};

describe("approved pickup cities", () => {
  it("contains exactly the 35 approved cities in order", () => {
    expect(PICKUP_CITIES.map((c) => c.name)).toEqual(APPROVED);
    expect(PICKUP_CITIES).toHaveLength(35);
  });
  it("has unique stable ids", () => {
    expect(new Set(PICKUP_CITY_IDS).size).toBe(35);
  });
  it("is frozen so it cannot be mutated at runtime", () => {
    expect(Object.isFrozen(PICKUP_CITIES)).toBe(true);
    expect(() => (PICKUP_CITIES as unknown as unknown[]).push({})).toThrow();
  });
  it.each(PICKUP_CITIES.map((c) => [c.name, c.id]))("accepts %s", (_n, id) => {
    expect(isApprovedPickupCityId(id)).toBe(true);
    const r = createBookingRequestSchema(() => NOW).safeParse({ ...valid, pickupCityId: id });
    expect(r.success).toBe(true);
  });
  it.each(["bengaluru", "Chennai", "other", "all", "", "madurai ", "__proto__", "constructor", "mumbai"])(
    "rejects unapproved value %j with the mandated message",
    (id) => {
      const r = createBookingRequestSchema(() => NOW).safeParse({ ...valid, pickupCityId: id });
      expect(r.success).toBe(false);
      if (!r.success) {
        const msgs = r.error.issues.map((i) => i.message);
        expect(msgs.some((m) => m === UNAUTHORIZED_CITY_MESSAGE || m.includes("select your pickup city"))).toBe(true);
      }
    },
  );
  it("uses the exact mandated rejection message", () => {
    expect(UNAUTHORIZED_CITY_MESSAGE).toBe(
      "Pickup service is currently available only in our listed service cities. Please select an available pickup location.",
    );
  });
  it("enforces the whitelist for admin-created bookings and edits", () => {
    const adminOk = { ...valid, source: "phone" as const };
    delete (adminOk as Record<string, unknown>).acceptedTerms;
    delete (adminOk as Record<string, unknown>).idempotencyKey;
    expect(createAdminBookingSchema(() => NOW).safeParse(adminOk).success).toBe(true);
    expect(createAdminBookingSchema(() => NOW).safeParse({ ...adminOk, pickupCityId: "bengaluru" }).success).toBe(false);
    expect(adminBookingEditSchema.safeParse({ pickupCityId: "bengaluru" }).success).toBe(false);
    expect(adminBookingEditSchema.safeParse({ pickupCityId: "salem" }).success).toBe(true);
  });
});

describe("drop location", () => {
  it.each([
    "Bengaluru Kempegowda Airport",
    "Hotel Taj, Mount Road, Chennai 600002",
    "Tiruchirappalli Junction Railway Station",
    "Tirupati",
    "அண்ணா நகர், சென்னை",
  ])("is unrestricted: %s", (drop) => {
    expect(createBookingRequestSchema(() => NOW).safeParse({ ...valid, dropLocation: drop }).success).toBe(true);
  });
  it("rejects HTML and control characters", () => {
    const s = createBookingRequestSchema(() => NOW);
    expect(s.safeParse({ ...valid, dropLocation: "<script>alert(1)</script>" }).success).toBe(false);
    expect(s.safeParse({ ...valid, dropLocation: "Hotel\u0000X" }).success).toBe(false);
    expect(s.safeParse({ ...valid, dropLocation: "ab" }).success).toBe(false);
    expect(s.safeParse({ ...valid, dropLocation: "x".repeat(201) }).success).toBe(false);
  });
});

describe("vehicles", () => {
  it("has exactly the six approved categories", () => {
    expect(VEHICLE_CATEGORIES.map((v) => v.name)).toEqual([
      "Force Urbania", "Tempo Traveller A/C", "Innova Crysta", "Swift / Etios", "A/C Sleeper Bus", "Volvo Bus",
    ]);
  });
  it.each([...VEHICLE_IDS])("accepts %s", (id) => {
    expect(createBookingRequestSchema(() => NOW).safeParse({ ...valid, vehicleId: id }).success).toBe(true);
  });
  it.each(["", "bus", "tesla", "Innova Crysta", "force-urbania "])("rejects invalid vehicle %j", (id) => {
    expect(createBookingRequestSchema(() => NOW).safeParse({ ...valid, vehicleId: id }).success).toBe(false);
  });
});

describe("customer details", () => {
  it("normalises and trims", () => {
    const r = createBookingRequestSchema(() => NOW).parse(valid);
    expect(r.fullName).toBe("Arun Kumar S.");
    expect(r.mobile).toBe("+919876543210");
  });
  it.each([
    ["9876543210", "+919876543210"],
    ["+91 98765-43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["0091 6000000000", "+916000000000"],
  ])("normalises mobile %s", (input, out) => expect(normalizeIndianMobile(input)).toBe(out));
  it.each(["12345", "5876543210", "98765432100", "+14155552671", "abcdefghij", "", "98765 4321a", "+91 12345 67890"])(
    "rejects mobile %j",
    (m) => expect(normalizeIndianMobile(m)).toBeNull(),
  );
  it.each(["A", "", "   ", "<b>x</b>", "John123@", "x".repeat(81)])("rejects name %j", (n) => {
    expect(createBookingRequestSchema(() => NOW).safeParse({ ...valid, fullName: n }).success).toBe(false);
  });
  it.each(["K. Ramaswamy", "S. Anand Kumar", "O'Brien", "Mary-Ann Smith", "முருகன்", "José Álvarez"])(
    "accepts name %s",
    (n) => expect(createBookingRequestSchema(() => NOW).safeParse({ ...valid, fullName: n }).success).toBe(true),
  );
  it("requires terms acknowledgement", () => {
    expect(createBookingRequestSchema(() => NOW).safeParse({ ...valid, acceptedTerms: false }).success).toBe(false);
  });
  it("rejects unknown fields (mass-assignment)", () => {
    expect(createBookingRequestSchema(() => NOW).safeParse({ ...valid, status: "confirmed" }).success).toBe(false);
    expect(createBookingRequestSchema(() => NOW).safeParse({ ...valid, quotationAmount: 1 }).success).toBe(false);
  });
});

describe("pickup date & time (Asia/Kolkata)", () => {
  const s = createBookingRequestSchema(() => NOW);
  it("accepts a future pickup", () => expect(s.safeParse(valid).success).toBe(true));
  it("rejects a past date", () => expect(s.safeParse({ ...valid, pickupDate: "2026-12-11" }).success).toBe(false));
  it("rejects earlier today (IST) but accepts later today", () => {
    expect(s.safeParse({ ...valid, pickupDate: "2026-12-12", pickupTime: "11:00" }).success).toBe(false);
    expect(s.safeParse({ ...valid, pickupDate: "2026-12-12", pickupTime: "11:30" }).success).toBe(false);
    expect(s.safeParse({ ...valid, pickupDate: "2026-12-12", pickupTime: "11:31" }).success).toBe(true);
  });
  it("rejects impossible dates and bad times", () => {
    expect(s.safeParse({ ...valid, pickupDate: "2026-02-30" }).success).toBe(false);
    expect(s.safeParse({ ...valid, pickupDate: "20-12-2026" }).success).toBe(false);
    expect(s.safeParse({ ...valid, pickupTime: "25:00" }).success).toBe(false);
    expect(s.safeParse({ ...valid, pickupTime: "9:30" }).success).toBe(false);
  });
  it("rejects dates too far in the future", () => {
    expect(s.safeParse({ ...valid, pickupDate: "2029-01-01" }).success).toBe(false);
  });
  it("converts IST to UTC correctly", () => {
    expect(istToUtc("2026-12-20", "09:30")?.toISOString()).toBe("2026-12-20T04:00:00.000Z");
    expect(istToUtc("2026-12-20", "00:15")?.toISOString()).toBe("2026-12-19T18:45:00.000Z");
    expect(utcToIstParts(new Date("2026-12-19T18:45:00.000Z"))).toEqual({ date: "2026-12-20", time: "00:15" });
    expect(todayInIst(new Date("2026-12-12T20:00:00Z"))).toBe("2026-12-13");
  });
  it("formats Indian date and 12h time", () => {
    expect(formatDateStringIN("2026-12-05")).toBe("05/12/2026");
    expect(formatTimeString12h("00:05")).toBe("12:05 AM");
    expect(formatTimeString12h("12:00")).toBe("12:00 PM");
    expect(formatTimeString12h("17:45")).toBe("5:45 PM");
  });
});

describe("booking status transitions", () => {
  it("allows the normal flow", () => {
    expect(canTransition("pending", "under_review")).toBe(true);
    expect(canTransition("under_review", "quotation_provided")).toBe(true);
    expect(canTransition("quotation_provided", "confirmed")).toBe(true);
    expect(canTransition("confirmed", "completed")).toBe(true);
  });
  it("blocks inappropriate transitions", () => {
    expect(canTransition("rejected", "completed")).toBe(false);
    expect(canTransition("pending", "completed")).toBe(false);
    expect(canTransition("pending", "confirmed")).toBe(false);
    expect(canTransition("cancelled", "confirmed")).toBe(false);
    expect(canTransition("completed", "cancelled")).toBe(false);
  });
  it("terminal states have no exits and nothing transitions to itself", () => {
    for (const s of ["completed", "cancelled", "rejected"] as const) expect(STATUS_TRANSITIONS[s]).toEqual([]);
    for (const s of BOOKING_STATUSES) expect(canTransition(s, s)).toBe(false);
  });
});

describe("roles & references", () => {
  it("applies role permissions", () => {
    expect(roleCan("owner", "manageSettings")).toBe(true);
    expect(roleCan("admin", "manageSettings")).toBe(false);
    expect(roleCan("viewer", "manageBookings")).toBe(false);
    expect(roleCan("viewer", "readBookings")).toBe(true);
    expect(roleCan(undefined, "readBookings")).toBe(false);
  });
  it("validates reference format", () => {
    expect(bookingReferenceSchema.safeParse("cab-20261212-a7x9k2").success).toBe(true);
    expect(bookingReferenceSchema.safeParse("CAB-20261212-A7X9K0").success).toBe(false);
    expect(bookingReferenceSchema.safeParse("CAB-1-ABC").success).toBe(false);
  });
});

describe("vehicle attachment applications", () => {
  const valid = { name: "Kumar R", email: " kumar@example.test ", mobile: "9876543210", experienceYears: "8", licenseNumber: "tn-09 20150012345", consent: true };

  it("normalises a valid application, with the vehicle fields optional", () => {
    const r = partnerApplicationSchema.parse(valid);
    expect(r).toMatchObject({ email: "kumar@example.test", mobile: "+919876543210", licenseNumber: "TN-09 20150012345" });
    expect(partnerApplicationSchema.safeParse({ ...valid, vehicleId: "", manufactureYear: "" }).success).toBe(true);
  });

  it("rejects bad values and unknown fields", () => {
    for (const over of [{ email: "a@b" }, { experienceYears: "" }, { experienceYears: "61" }, { experienceYears: "2.5" }, { licenseNumber: "ABCDEFGHIJ" }, { manufactureYear: "1900" }, { consent: false }, { extra: 1 }]) {
      expect(partnerApplicationSchema.safeParse({ ...valid, ...over }).success, JSON.stringify(over)).toBe(false);
    }
  });

  it("offers this year and the 25 before it, on the IST calendar", () => {
    const years = manufactureYears(new Date("2026-12-31T19:00:00Z")); // already 1 January in India
    expect([years[0], years.at(-1), years.length]).toEqual([2027, 2002, 26]);
  });
});
