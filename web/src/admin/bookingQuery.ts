import type { DocumentData, Query, QueryConstraint, QueryDocumentSnapshot } from "firebase/firestore";
import { istToUtc, normalizeIndianMobile } from "@shared";
import { BookingFilters, BookingRecord, fs, toBooking } from "./data";

export const PAGE_SIZE = 20;

/** Search takes precedence over filters (Firestore can't combine free-text search with them). */
export function isSearching(f: BookingFilters) {
  return f.q.trim().length > 0;
}

async function constraintsFor(f: BookingFilters): Promise<{ constraints: QueryConstraint[]; impossible: boolean }> {
  const { where, orderBy, Timestamp } = await fs();
  const c: QueryConstraint[] = [];
  const q = f.q.trim();

  if (q) {
    if (/^CAB-/i.test(q)) {
      c.push(where("reference", "==", q.toUpperCase()));
    } else if (/^[+\d][\d\s\-+()]{5,}$/.test(q)) {
      const m = normalizeIndianMobile(q);
      if (!m) return { constraints: [], impossible: true };
      c.push(where("mobile", "==", m), orderBy("createdAt", "desc"));
    } else {
      const lower = q.toLowerCase().replace(/\s+/g, " ");
      c.push(where("nameLower", ">=", lower), where("nameLower", "<=", lower + ""), orderBy("nameLower"));
    }
    return { constraints: c, impossible: false };
  }

  if (f.status) c.push(where("status", "==", f.status));
  if (f.pickupCityId) c.push(where("pickupCityId", "==", f.pickupCityId));
  if (f.vehicleId) c.push(where("vehicleId", "==", f.vehicleId));
  if (f.from) {
    const start = istToUtc(f.from, "00:00");
    if (start) c.push(where(f.basis, ">=", Timestamp.fromDate(start)));
  }
  if (f.to) {
    const end = istToUtc(f.to, "00:00");
    if (end) c.push(where(f.basis, "<", Timestamp.fromMillis(end.getTime() + 86_400_000)));
  }
  c.push(orderBy(f.basis, f.dir));
  return { constraints: c, impossible: false };
}

export interface PageResult {
  rows: BookingRecord[];
  docs: QueryDocumentSnapshot<DocumentData>[];
  hasMore: boolean;
}

export async function fetchBookingsPage(f: BookingFilters, after?: QueryDocumentSnapshot<DocumentData>, size = PAGE_SIZE): Promise<PageResult> {
  const { db, collection, query, limit, startAfter, getDocs } = await fs();
  const { constraints, impossible } = await constraintsFor(f);
  if (impossible) return { rows: [], docs: [], hasMore: false };
  const q: Query = query(collection(db, "bookings"), ...constraints, ...(after ? [startAfter(after)] : []), limit(size + 1));
  const snap = await getDocs(q);
  const docs = snap.docs.slice(0, size);
  return { rows: docs.map((d) => toBooking(d.id, d.data())), docs, hasMore: snap.docs.length > size };
}

export async function countBookings(f: BookingFilters): Promise<number | null> {
  try {
    const { db, collection, query, getCountFromServer } = await fs();
    const { constraints, impossible } = await constraintsFor(f);
    if (impossible) return 0;
    // orderBy is irrelevant for counting but harmless
    const snap = await getCountFromServer(query(collection(db, "bookings"), ...constraints));
    return snap.data().count;
  } catch {
    return null;
  }
}

/** Walk pages to collect up to `max` records for export. */
export async function fetchAllForExport(f: BookingFilters, max = 2000): Promise<BookingRecord[]> {
  const out: BookingRecord[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | undefined;
  while (out.length < max) {
    const page = await fetchBookingsPage(f, cursor, 250);
    out.push(...page.rows);
    if (!page.hasMore || page.docs.length === 0) break;
    cursor = page.docs[page.docs.length - 1];
  }
  return out.slice(0, max);
}
