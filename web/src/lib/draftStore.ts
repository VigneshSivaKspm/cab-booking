import { useSyncExternalStore } from "react";

/**
 * Tiny external store for the in-progress booking. It lets "Book This Vehicle"
 * and "Book from <city>" buttons anywhere on the site preselect values in the
 * booking form, and keeps what the customer typed across recoverable errors
 * and page refreshes (sessionStorage — cleared when the tab closes).
 */
export interface Draft {
  fullName: string;
  mobile: string;
  pickupCityId: string;
  dropLocation: string;
  pickupDate: string;
  pickupTime: string;
  vehicleId: string;
  acceptedTerms: boolean;
}

export interface DraftState {
  values: Draft;
  /** Incremented whenever outside code presets a field, so the form can re-sync. */
  presetNonce: number;
  /** Stable per attempt; regenerated only after a successful submission. */
  idempotencyKey: string;
  startedAt: number;
}

const KEY = "cab.draft.v1";
const empty: Draft = {
  fullName: "",
  mobile: "",
  pickupCityId: "",
  dropLocation: "",
  pickupDate: "",
  pickupTime: "",
  vehicleId: "",
  acceptedTerms: false,
};

export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 32);
}

function load(): DraftState {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DraftState;
      if (parsed?.values && parsed.idempotencyKey) return { ...parsed, values: { ...empty, ...parsed.values } };
    }
  } catch {
    /* ignore */
  }
  return { values: { ...empty }, presetNonce: 0, idempotencyKey: newIdempotencyKey(), startedAt: Date.now() };
}

let state: DraftState = typeof window === "undefined" ? { values: { ...empty }, presetNonce: 0, idempotencyKey: "ssr", startedAt: 0 } : load();
const listeners = new Set<() => void>();

function commit(next: DraftState) {
  state = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((l) => l());
}

export const draftStore = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  /** Sync typed values from the form (does not bump presetNonce). */
  sync(values: Partial<Draft>) {
    commit({ ...state, values: { ...state.values, ...values } });
  },
  /** Preset from outside the form (vehicle card, city shortcut). */
  preset(values: Partial<Draft>) {
    commit({ ...state, values: { ...state.values, ...values }, presetNonce: state.presetNonce + 1 });
  },
  /** After a successful booking: clear everything and rotate the idempotency key. */
  reset() {
    commit({ values: { ...empty }, presetNonce: state.presetNonce + 1, idempotencyKey: newIdempotencyKey(), startedAt: Date.now() });
  },
};

export function useDraft(): DraftState {
  return useSyncExternalStore(draftStore.subscribe, draftStore.get, draftStore.get);
}
