import { afterAll, beforeAll, describe, it } from "vitest";
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, query, where, limit } from "firebase/firestore";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-cab-rules",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "bookings/b1"), { reference: "CAB-20261212-AAAAAA", fullName: "Test", mobile: "+919876543210", status: "pending" });
    await setDoc(doc(db, "vehicles/force-urbania"), { name: "Force Urbania" });
    await setDoc(doc(db, "business_settings/public"), { companyName: "X" });
    await setDoc(doc(db, "business_settings/private"), { notifications: { adminEmails: ["a@b.c"] } });
    await setDoc(doc(db, "notifications/n1"), { title: "t", read: false, status: "sent" });
    await setDoc(doc(db, "audit_logs/a1"), { action: "x" });
    await setDoc(doc(db, "contact_enquiries/e1"), { message: "m" });
    await setDoc(doc(db, "partner_applications/p1"), { licenseNumber: "x" });
    await setDoc(doc(db, "administrators/owner1"), { role: "owner", disabled: false });
    await setDoc(doc(db, "administrators/admin1"), { role: "admin", disabled: false });
    await setDoc(doc(db, "administrators/viewer1"), { role: "viewer" }); // no "disabled" field at all
    await setDoc(doc(db, "administrators/gone1"), { role: "admin", disabled: true });
    for (const c of ["booking_access_tokens", "booking_refs", "booking_fingerprints", "idempotency_keys", "rate_limits", "tracking_otps"]) {
      await setDoc(doc(db, `${c}/x`), { secret: "s" });
    }
  });
});
afterAll(async () => env.cleanup());

const as = (uid: string, role: string) => env.authenticatedContext(uid, { role }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe("Firestore security rules", () => {
  it("public visitors cannot read or write bookings", async () => {
    await assertFails(getDoc(doc(anon(), "bookings/b1")));
    await assertFails(getDocs(collection(anon(), "bookings")));
    await assertFails(setDoc(doc(anon(), "bookings/new"), { fullName: "Hacker", pickupCityId: "bengaluru" }));
    await assertFails(updateDoc(doc(anon(), "bookings/b1"), { status: "confirmed" }));
    await assertFails(deleteDoc(doc(anon(), "bookings/b1")));
  });

  it("signed-in users without a staff role cannot read bookings", async () => {
    const db = env.authenticatedContext("random", {}).firestore();
    await assertFails(getDoc(doc(db, "bookings/b1")));
    await assertFails(getDoc(doc(as("random", "customer"), "bookings/b1")));
  });

  it("active staff (even without a disabled field) can read bookings but nobody can write from the client", async () => {
    for (const [uid, role] of [["owner1", "owner"], ["admin1", "admin"], ["viewer1", "viewer"]] as const) {
      await assertSucceeds(getDoc(doc(as(uid, role), "bookings/b1")));
      await assertSucceeds(getDocs(query(collection(as(uid, role), "bookings"), where("status", "==", "pending"), limit(5))));
      await assertFails(updateDoc(doc(as(uid, role), "bookings/b1"), { status: "confirmed" }));
      await assertFails(setDoc(doc(as(uid, role), "bookings/b2"), { x: 1 }));
      await assertFails(deleteDoc(doc(as(uid, role), "bookings/b1")));
    }
  });

  it("a disabled administrator or a forged role claim is denied", async () => {
    await assertFails(getDoc(doc(as("gone1", "admin"), "bookings/b1")));
    await assertFails(getDoc(doc(as("admin1", "owner"), "bookings/b1"))); // claim ≠ administrators record
    await assertFails(getDoc(doc(as("nobody", "admin"), "bookings/b1"))); // no administrators record
  });

  it("vehicles and public settings are readable by anyone, writable by no one", async () => {
    await assertSucceeds(getDoc(doc(anon(), "vehicles/force-urbania")));
    await assertSucceeds(getDoc(doc(anon(), "business_settings/public")));
    await assertFails(setDoc(doc(as("owner1", "owner"), "vehicles/force-urbania"), { name: "Hacked" }));
    await assertFails(setDoc(doc(as("owner1", "owner"), "business_settings/public"), { companyName: "Hacked" }));
    await assertFails(setDoc(doc(as("owner1", "owner"), "vehicles/new-vehicle"), { name: "Extra" }));
  });

  it("private settings and audit logs are restricted by role", async () => {
    await assertFails(getDoc(doc(anon(), "business_settings/private")));
    await assertFails(getDoc(doc(as("admin1", "admin"), "business_settings/private")));
    await assertSucceeds(getDoc(doc(as("owner1", "owner"), "business_settings/private")));
    await assertSucceeds(getDoc(doc(as("admin1", "admin"), "audit_logs/a1")));
    await assertFails(getDoc(doc(as("viewer1", "viewer"), "audit_logs/a1")));
    await assertFails(getDoc(doc(anon(), "audit_logs/a1")));
  });

  it("staff may only toggle the read flag on notifications", async () => {
    await assertFails(getDoc(doc(anon(), "notifications/n1")));
    await assertSucceeds(getDoc(doc(as("viewer1", "viewer"), "notifications/n1")));
    await assertSucceeds(updateDoc(doc(as("admin1", "admin"), "notifications/n1"), { read: true }));
    await assertFails(updateDoc(doc(as("admin1", "admin"), "notifications/n1"), { title: "changed" }));
    await assertFails(updateDoc(doc(as("admin1", "admin"), "notifications/n1"), { read: "yes" }));
    await assertFails(setDoc(doc(as("admin1", "admin"), "notifications/n2"), { title: "x", read: false }));
  });

  it("administrators can read only their own record (owner reads all); nobody writes", async () => {
    await assertSucceeds(getDoc(doc(as("admin1", "admin"), "administrators/admin1")));
    await assertFails(getDoc(doc(as("admin1", "admin"), "administrators/owner1")));
    await assertSucceeds(getDoc(doc(as("owner1", "owner"), "administrators/admin1")));
    await assertFails(updateDoc(doc(as("admin1", "admin"), "administrators/admin1"), { role: "owner" }));
  });

  it("vehicle applications are readable by owner and admin only, and never writable", async () => {
    await assertSucceeds(getDoc(doc(as("owner1", "owner"), "partner_applications/p1")));
    await assertSucceeds(getDoc(doc(as("admin1", "admin"), "partner_applications/p1")));
    await assertFails(getDoc(doc(as("viewer1", "viewer"), "partner_applications/p1")));
    await assertFails(getDoc(doc(anon(), "partner_applications/p1")));
    await assertFails(setDoc(doc(anon(), "partner_applications/new"), { licenseNumber: "y" }));
    await assertFails(setDoc(doc(as("owner1", "owner"), "partner_applications/p1"), { licenseNumber: "y" }));
  });

  it("enquiries are staff-read only; internal collections are inaccessible to everyone", async () => {
    await assertFails(getDoc(doc(anon(), "contact_enquiries/e1")));
    await assertSucceeds(getDoc(doc(as("viewer1", "viewer"), "contact_enquiries/e1")));
    await assertFails(setDoc(doc(anon(), "contact_enquiries/new"), { message: "x" }));
    for (const c of ["booking_access_tokens", "booking_refs", "booking_fingerprints", "idempotency_keys", "rate_limits", "tracking_otps"]) {
      await assertFails(getDoc(doc(as("owner1", "owner"), `${c}/x`)));
      await assertFails(getDoc(doc(anon(), `${c}/x`)));
      await assertFails(setDoc(doc(as("owner1", "owner"), `${c}/y`), { a: 1 }));
    }
  });

  it("unknown collections are denied by default", async () => {
    await assertFails(getDoc(doc(as("owner1", "owner"), "pickup_cities/bengaluru")));
    await assertFails(setDoc(doc(as("owner1", "owner"), "pickup_cities/bengaluru"), { name: "Bengaluru" }));
  });
});
