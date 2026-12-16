const e = import.meta.env;

export const env = {
  firebase: {
    apiKey: e.VITE_FIREBASE_API_KEY as string | undefined,
    authDomain: e.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
    projectId: e.VITE_FIREBASE_PROJECT_ID as string | undefined,
    storageBucket: e.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
    messagingSenderId: e.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
    appId: e.VITE_FIREBASE_APP_ID as string | undefined,
  },
  useEmulators: e.VITE_USE_EMULATORS === "true",
  functionsRegion: (e.VITE_FUNCTIONS_REGION as string | undefined) || "asia-south1",
  appCheckSiteKey: e.VITE_APPCHECK_SITE_KEY as string | undefined,
  appCheckDebug: e.VITE_APPCHECK_DEBUG === "true",
  /** Number that receives every booking, application and message. */
  whatsappNumber: (e.VITE_WHATSAPP_NUMBER as string | undefined) || "+919655030405",
  siteUrl: ((e.VITE_SITE_URL as string | undefined) || "").replace(/\/$/, ""),
  isDev: e.DEV,
};

export const firebaseConfigured = Boolean(env.firebase.projectId && env.firebase.apiKey);
