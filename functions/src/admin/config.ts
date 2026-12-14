import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import {
  getVehicleCategory,
  isVehicleId,
  notificationPrefsSchema,
  publicSettingsSchema,
  vehicleSettingsSchema,
} from "../shared";
import { db } from "../lib/admin";
import { auditDoc } from "../lib/audit";
import { callableBase, parseOrThrow, toSafeError } from "../lib/http";
import { requireStaff } from "../lib/staff";

/**
 * Fleet management: only the six approved categories can be configured.
 * Seating capacity / amenities appear on the public site only when entered here.
 */
export const adminUpdateVehicle = onCall(callableBase, async (request) => {
  try {
    const actor = await requireStaff(request, "manageFleet");
    const input = parseOrThrow(vehicleSettingsSchema, request.data);
    if (!isVehicleId(input.vehicleId)) throw new HttpsError("invalid-argument", "Unknown vehicle category.");
    const category = getVehicleCategory(input.vehicleId)!;
    const { vehicleId, ...rest } = input;
    const batch = db.batch();
    batch.set(
      db.collection("vehicles").doc(vehicleId),
      { id: vehicleId, name: category.name, ...rest, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
    const a = auditDoc({ actor, action: "fleet.update", details: { vehicleId, available: rest.available } });
    batch.create(a.ref, a.data);
    await batch.commit();
    return { ok: true };
  } catch (err) {
    throw toSafeError(err, "adminUpdateVehicle");
  }
});

/** Business settings (owner only). Strict schema: unknown keys — such as pickup cities — are rejected. */
export const adminUpdateSettings = onCall(callableBase, async (request) => {
  try {
    const actor = await requireStaff(request, "manageSettings");
    const raw = (request.data ?? {}) as { public?: unknown; notifications?: unknown };
    if (Object.keys(raw).some((k) => k !== "public" && k !== "notifications")) {
      throw new HttpsError("invalid-argument", "Unsupported settings section.");
    }
    const batch = db.batch();
    const touched: string[] = [];
    if (raw.public !== undefined) {
      const value = parseOrThrow(publicSettingsSchema, raw.public);
      batch.set(db.doc("business_settings/public"), { ...value, updatedAt: FieldValue.serverTimestamp() });
      touched.push("public");
    }
    if (raw.notifications !== undefined) {
      const value = parseOrThrow(notificationPrefsSchema, raw.notifications);
      batch.set(db.doc("business_settings/private"), { notifications: value, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      touched.push("notifications");
    }
    if (touched.length === 0) throw new HttpsError("invalid-argument", "Nothing to update.");
    const a = auditDoc({ actor, action: "settings.update", details: { sections: touched } });
    batch.create(a.ref, a.data);
    await batch.commit();
    return { ok: true };
  } catch (err) {
    throw toSafeError(err, "adminUpdateSettings");
  }
});
