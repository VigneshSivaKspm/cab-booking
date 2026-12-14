/**
 * Business time handling. The business timezone is Asia/Kolkata (IST,
 * UTC+05:30, no daylight saving). Customers enter pickup date/time in IST;
 * timestamps are stored in UTC and rendered back in IST.
 */

export const BUSINESS_TIMEZONE = "Asia/Kolkata";
export const IST_OFFSET_MINUTES = 330;
const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60_000;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidDateString(date: string): boolean {
  const m = DATE_RE.exec(date);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

export function isValidTimeString(time: string): boolean {
  return TIME_RE.test(time);
}

/** Convert an IST wall-clock date (YYYY-MM-DD) + time (HH:mm) to a UTC Date. */
export function istToUtc(date: string, time: string): Date | null {
  if (!isValidDateString(date) || !isValidTimeString(time)) return null;
  const [y, mo, d] = date.split("-").map(Number) as [number, number, number];
  const [h, mi] = time.split(":").map(Number) as [number, number];
  return new Date(Date.UTC(y, mo - 1, d, h, mi) - IST_OFFSET_MS);
}

/** The current calendar date in IST as YYYY-MM-DD. */
export function todayInIst(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

/** YYYYMMDD in IST (used in booking references). */
export function compactDateInIst(now: Date = new Date()): string {
  return todayInIst(now).replace(/-/g, "");
}

/** Split a UTC instant back into IST date + time strings. */
export function utcToIstParts(instant: Date): { date: string; time: string } {
  const shifted = new Date(instant.getTime() + IST_OFFSET_MS);
  const iso = shifted.toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

export function formatIstDate(instant: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: BUSINESS_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(instant);
}

export function formatIstTime(instant: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: BUSINESS_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(instant)
    .replace(/\b(am|pm)\b/i, (s) => s.toUpperCase());
}

export function formatIstDateTime(instant: Date): string {
  return `${formatIstDate(instant)}, ${formatIstTime(instant)} IST`;
}

/** DD/MM/YYYY from a YYYY-MM-DD string (Indian display format). */
export function formatDateStringIN(date: string): string {
  if (!isValidDateString(date)) return "";
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

/** "14:30" -> "2:30 PM" */
export function formatTimeString12h(time: string): string {
  if (!isValidTimeString(time)) return "";
  const [h, m] = time.split(":").map(Number) as [number, number];
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}
