import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

export const ADMIN_EMAIL = "owner@example.test";
export const ADMIN_PASSWORD = "Emulator-only-pass-123";

/** Seeds reference data and an owner account — refuses to run outside the emulators. */
export default function globalSetup() {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error("Full-stack tests must run inside `firebase emulators:exec` (npm run test:fullstack).");
  }
  const root = resolve(process.cwd(), "..");
  const run = (args: string[]) =>
    execFileSync(process.execPath, args, { cwd: root, stdio: "pipe", env: { ...process.env, ADMIN_PASSWORD } });
  run(["scripts/seed-firestore.mjs", "--project", "demo-cab-booking"]);
  run(["scripts/create-admin.mjs", "--project", "demo-cab-booking", "--email", ADMIN_EMAIL, "--role", "owner"]);
}
