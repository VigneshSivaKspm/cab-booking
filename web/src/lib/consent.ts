import { useSyncExternalStore } from "react";

export type Consent = "granted" | "denied" | "unset";
const KEY = "cab.consent.analytics.v1";
const listeners = new Set<() => void>();

export function getConsent(): Consent {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : "unset";
  } catch {
    return "unset";
  }
}
export function setConsent(v: "granted" | "denied") {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}
export function useConsent(): Consent {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getConsent,
    () => "unset" as Consent,
  );
}
