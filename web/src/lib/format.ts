import { formatIstDateTime, formatIstDate, formatIstTime } from "@shared";

export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

export const fmtDateTimeIst = (iso: string | Date) => formatIstDateTime(typeof iso === "string" ? new Date(iso) : iso);
export const fmtDateIst = (iso: string | Date) => formatIstDate(typeof iso === "string" ? new Date(iso) : iso);
export const fmtTimeIst = (iso: string | Date) => formatIstTime(typeof iso === "string" ? new Date(iso) : iso);

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/** Protects against CSV/Excel formula injection by prefixing risky cells. */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
