import type { BookingStatus } from "@shared";
import { getDb } from "@/lib/firebase";

/** Firestore → plain objects for the admin UI (Timestamps become Dates). */
export interface BookingRecord {
  id: string;
  reference: string;
  fullName: string;
  mobile: string;
  pickupCityId: string;
  pickupCityName: string;
  dropLocation: string;
  pickupAt: Date;
  vehicleId: string;
  vehicleName: string;
  status: BookingStatus;
  quotationAmount: number | null;
  customerNote: string | null;
  internalNotes: { text: string; by: string; at: Date }[];
  source: string;
  createdAt: Date;
  updatedAt: Date;
  statusHistory: { status: BookingStatus; at: Date; by: string; note: string | null }[];
  termsAcknowledged: boolean;
  termsVersion: string | null;
}

type TS = { toDate: () => Date } | null | undefined;
const d = (t: TS) => (t && typeof t.toDate === "function" ? t.toDate() : new Date(0));

export function toBooking(id: string, x: Record<string, any>): BookingRecord {
  return {
    id,
    reference: x.reference,
    fullName: x.fullName,
    mobile: x.mobile,
    pickupCityId: x.pickupCityId,
    pickupCityName: x.pickupCityName,
    dropLocation: x.dropLocation,
    pickupAt: d(x.pickupAt),
    vehicleId: x.vehicleId,
    vehicleName: x.vehicleName,
    status: x.status,
    quotationAmount: typeof x.quotationAmount === "number" ? x.quotationAmount : null,
    customerNote: x.customerNote ?? null,
    internalNotes: (x.internalNotes ?? []).map((n: any) => ({ text: n.text, by: n.by, at: d(n.at) })),
    source: x.source ?? "website",
    createdAt: d(x.createdAt),
    updatedAt: d(x.updatedAt),
    statusHistory: (x.statusHistory ?? []).map((h: any) => ({ status: h.status, at: d(h.at), by: h.by, note: h.note ?? null })),
    termsAcknowledged: !!x.termsAcknowledged,
    termsVersion: x.termsVersion ?? null,
  };
}

export async function fs() {
  const [db, mod] = await Promise.all([getDb(), import("firebase/firestore")]);
  return { db, ...mod };
}

export interface BookingFilters {
  q: string;
  status: string;
  pickupCityId: string;
  vehicleId: string;
  /** Which timestamp the date range and sorting apply to */
  basis: "createdAt" | "pickupAt";
  dir: "desc" | "asc";
  /** YYYY-MM-DD (IST) */
  from: string;
  to: string;
}

export const DEFAULT_FILTERS: BookingFilters = { q: "", status: "", pickupCityId: "", vehicleId: "", basis: "createdAt", dir: "desc", from: "", to: "" };
