/**
 * Remembers expiring, single-booking access tokens on THIS device so the
 * customer can reopen tracking without an OTP. Tokens are opaque, expire
 * server-side, and can be forgotten at any time from the Track page.
 */
const KEY = "cab.access.v1";

interface Entry {
  token: string;
  expiresAt: string;
}

function read(): Record<string, Entry> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Entry>;
  } catch {
    return {};
  }
}

export function saveAccess(reference: string, token: string, expiresAt: string) {
  const all = read();
  all[reference] = { token, expiresAt };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

export function getAccess(reference: string): string | null {
  const e = read()[reference];
  if (!e || new Date(e.expiresAt).getTime() < Date.now()) return null;
  return e.token;
}

export function listReferences(): string[] {
  const all = read();
  return Object.keys(all).filter((r) => new Date(all[r]!.expiresAt).getTime() > Date.now());
}

export function forgetAccess(reference?: string) {
  if (!reference) {
    localStorage.removeItem(KEY);
    return;
  }
  const all = read();
  delete all[reference];
  localStorage.setItem(KEY, JSON.stringify(all));
}

/** Secure share link: the token lives in the URL fragment so it is never sent to servers or logged. */
export function trackingLink(reference: string, token: string): string {
  return `${window.location.origin}/track#ref=${encodeURIComponent(reference)}&t=${encodeURIComponent(token)}`;
}
