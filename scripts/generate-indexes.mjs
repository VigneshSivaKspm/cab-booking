// Generates firestore.indexes.json for the admin booking table.
// Equality filters on any subset of {status, pickupCityId, vehicleId} combined
// with ordering / range on createdAt or pickupAt.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const filters = ["status", "pickupCityId", "vehicleId"];
const orders = ["createdAt", "pickupAt"];
const indexes = [];

for (let mask = 1; mask < 1 << filters.length; mask++) {
  const eq = filters.filter((_, i) => mask & (1 << i));
  for (const order of orders) {
    indexes.push({
      collectionGroup: "bookings",
      queryScope: "COLLECTION",
      fields: [...eq.map((f) => ({ fieldPath: f, order: "ASCENDING" })), { fieldPath: order, order: "DESCENDING" }],
    });
  }
}
// Dashboard: status IN [...] + pickupAt range/order; reminders; mobile & name lookups
indexes.push({
  collectionGroup: "bookings",
  queryScope: "COLLECTION",
  fields: [
    { fieldPath: "mobile", order: "ASCENDING" },
    { fieldPath: "createdAt", order: "DESCENDING" },
  ],
});
indexes.push({
  collectionGroup: "bookings",
  queryScope: "COLLECTION",
  fields: [
    { fieldPath: "nameLower", order: "ASCENDING" },
    { fieldPath: "createdAt", order: "DESCENDING" },
  ],
});
indexes.push({
  collectionGroup: "audit_logs",
  queryScope: "COLLECTION",
  fields: [
    { fieldPath: "bookingId", order: "ASCENDING" },
    { fieldPath: "createdAt", order: "DESCENDING" },
  ],
});
indexes.push({
  collectionGroup: "notifications",
  queryScope: "COLLECTION",
  fields: [
    { fieldPath: "channel", order: "ASCENDING" },
    { fieldPath: "createdAt", order: "DESCENDING" },
  ],
});

const fieldOverrides = ["rate_limits", "idempotency_keys", "booking_fingerprints", "booking_access_tokens", "tracking_otps"].map(
  (collectionGroup) => ({
    collectionGroup,
    fieldPath: "expireAt",
    ttl: true,
    indexes: [
      { order: "ASCENDING", queryScope: "COLLECTION" },
      { order: "DESCENDING", queryScope: "COLLECTION" },
    ],
  }),
);

writeFileSync(join(root, "firestore.indexes.json"), JSON.stringify({ indexes, fieldOverrides }, null, 2) + "\n");
console.log(`firestore.indexes.json written (${indexes.length} composite indexes, ${fieldOverrides.length} TTL policies)`);
