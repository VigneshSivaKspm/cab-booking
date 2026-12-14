#!/usr/bin/env node
/**
 * Creates (or promotes) a staff account:
 *   1. Firebase Auth user (created if missing)
 *   2. custom claim { role }
 *   3. administrators/{uid} document (checked server-side on every privileged call)
 *
 * Usage:
 *   node scripts/create-admin.mjs --project <id> --email owner@yourdomain.in --role owner
 *
 * Roles: owner | admin | viewer
 * Password: set ADMIN_PASSWORD in the environment (min 12 chars). If omitted for a
 * NEW user, a random one is generated and printed once — change it via
 * "Forgot password" on the admin login page.
 *
 * Emulator:  FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
 *            node scripts/create-admin.mjs --project demo-cab-booking --email you@example.test --role owner
 * Real:      GOOGLE_APPLICATION_CREDENTIALS=service-account.json node scripts/create-admin.mjs ...
 *
 * Never commit service-account keys or passwords.
 */
import { randomBytes } from "node:crypto";
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const ROLES = ["owner", "admin", "viewer"];

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

const projectId = arg("project") ?? process.env.GCLOUD_PROJECT;
const email = (arg("email") ?? "").trim().toLowerCase();
const role = arg("role") ?? "owner";

if (!projectId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !ROLES.includes(role)) {
  console.error("Usage: node scripts/create-admin.mjs --project <id> --email <email> --role <owner|admin|viewer>");
  process.exit(1);
}

const usingEmulator = !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
initializeApp({ projectId, ...(usingEmulator ? {} : { credential: applicationDefault() }) });
const auth = getAuth();
const db = getFirestore();

let user;
let generated = null;
try {
  user = await auth.getUserByEmail(email);
  console.log(`Existing user found: ${user.uid}`);
} catch (e) {
  if (e?.code !== "auth/user-not-found") throw e;
  let password = process.env.ADMIN_PASSWORD;
  if (password !== undefined && password.length < 12) {
    console.error("ADMIN_PASSWORD must be at least 12 characters.");
    process.exit(1);
  }
  if (!password) {
    generated = password = randomBytes(15).toString("base64url");
  }
  user = await auth.createUser({ email, password, emailVerified: true });
  console.log(`Created user: ${user.uid}`);
}

await auth.setCustomUserClaims(user.uid, { role });
await db.collection("administrators").doc(user.uid).set(
  { email, role, disabled: false, updatedAt: FieldValue.serverTimestamp() },
  { merge: true },
);
await db.collection("audit_logs").add({
  action: "staff.provisioned",
  actorUid: "script:create-admin",
  actorEmail: "",
  actorRole: "system",
  bookingId: null,
  reference: null,
  details: { targetUid: user.uid, email, role },
  createdAt: FieldValue.serverTimestamp(),
});

console.log(`\n${email} is now "${role}" in ${usingEmulator ? "the emulator" : projectId}.`);
if (generated) console.log(`Temporary password (shown once): ${generated}\nSign in, then use "Forgot password" to set your own.`);
console.log("The user must sign out and in again for the role claim to take effect.");
