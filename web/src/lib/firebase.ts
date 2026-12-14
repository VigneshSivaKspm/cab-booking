import type { FirebaseApp } from "firebase/app";
import { env, firebaseConfigured } from "@/config/env";

/**
 * Firebase is loaded lazily (dynamic imports) so the marketing pages ship
 * without the SDK on the critical path and stay fast on mobile networks.
 */
let appPromise: Promise<FirebaseApp> | undefined;

export function getApp(): Promise<FirebaseApp> {
  if (!firebaseConfigured) return Promise.reject(new Error("FIREBASE_NOT_CONFIGURED"));
  appPromise ??= (async () => {
    const { initializeApp } = await import("firebase/app");
    const app = initializeApp({
      apiKey: env.firebase.apiKey,
      authDomain: env.firebase.authDomain,
      projectId: env.firebase.projectId,
      storageBucket: env.firebase.storageBucket,
      messagingSenderId: env.firebase.messagingSenderId,
      appId: env.firebase.appId,
    });
    if (env.appCheckSiteKey && !env.useEmulators) {
      if (env.appCheckDebug) (self as unknown as Record<string, unknown>).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import("firebase/app-check");
      initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(env.appCheckSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }
    return app;
  })();
  return appPromise;
}

let dbPromise: Promise<import("firebase/firestore").Firestore> | undefined;
export function getDb() {
  dbPromise ??= (async () => {
    const app = await getApp();
    const { getFirestore, connectFirestoreEmulator } = await import("firebase/firestore");
    const db = getFirestore(app);
    if (env.useEmulators) connectFirestoreEmulator(db, "127.0.0.1", 8080);
    return db;
  })();
  return dbPromise;
}

let fnPromise: Promise<import("firebase/functions").Functions> | undefined;
export function getFns() {
  fnPromise ??= (async () => {
    const app = await getApp();
    const { getFunctions, connectFunctionsEmulator } = await import("firebase/functions");
    const fns = getFunctions(app, env.functionsRegion);
    if (env.useEmulators) connectFunctionsEmulator(fns, "127.0.0.1", 5001);
    return fns;
  })();
  return fnPromise;
}

let authPromise: Promise<import("firebase/auth").Auth> | undefined;
export function getAuthInstance() {
  authPromise ??= (async () => {
    const app = await getApp();
    const { getAuth, connectAuthEmulator, setPersistence, browserSessionPersistence } = await import("firebase/auth");
    const auth = getAuth(app);
    // Session-only persistence: signing out when the browser closes
    await setPersistence(auth, browserSessionPersistence);
    if (env.useEmulators) connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    return auth;
  })();
  return authPromise;
}

let storagePromise: Promise<import("firebase/storage").FirebaseStorage> | undefined;
export function getStorageInstance() {
  storagePromise ??= (async () => {
    const app = await getApp();
    const { getStorage, connectStorageEmulator } = await import("firebase/storage");
    const s = getStorage(app);
    if (env.useEmulators) connectStorageEmulator(s, "127.0.0.1", 9199);
    return s;
  })();
  return storagePromise;
}
