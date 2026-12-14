#!/usr/bin/env node
/**
 * Initialises the reference data the application needs. Safe to re-run:
 * existing vehicle documents are NEVER overwritten (the admin may have edited
 * them), only missing ones are created.
 *
 * Creates:   vehicles/{six approved categories}
 * Never creates: bookings, customers or any demo data.
 *
 * Usage (needs `npm run build -w functions` first):
 *   Emulator:   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node scripts/seed-firestore.mjs --project demo-cab-booking
 *   Real:       GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/seed-firestore.mjs --project <id>
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

const projectId = arg("project") ?? process.env.GCLOUD_PROJECT;
if (!projectId) {
  console.error("Missing --project <firebase-project-id>");
  process.exit(1);
}
const usingEmulator = !!process.env.FIRESTORE_EMULATOR_HOST;
initializeApp({ projectId, ...(usingEmulator ? {} : { credential: applicationDefault() }) });

const { VEHICLE_CATEGORIES } = await import(pathToFileURL(path.join(root, "functions/lib/shared/vehicles.js")).href);

const db = getFirestore();
let created = 0;
for (const v of VEHICLE_CATEGORIES) {
  const ref = db.collection("vehicles").doc(v.id);
  const snap = await ref.get();
  if (snap.exists) continue;
  await ref.set({
    id: v.id,
    name: v.name,
    imageUrl: "",
    description: v.description,
    // Intentionally unset: only the business can verify these.
    seatingCapacity: null,
    amenities: [],
    available: true,
    displayOrder: v.order,
    createdAt: FieldValue.serverTimestamp(),
  });
  created++;
}
console.log(`Vehicles: ${created} created, ${VEHICLE_CATEGORIES.length - created} already existed.`);
console.log(`Done (${usingEmulator ? "emulator" : "project " + projectId}). No bookings or demo data were written.`);
