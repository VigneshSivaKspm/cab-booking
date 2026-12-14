import type { BookingStatus } from "./status";

export const BOOKING_SOURCES = ["website", "phone", "whatsapp", "walk_in", "other"] as const;
export type BookingSource = (typeof BOOKING_SOURCES)[number];

export const CURRENCY = "INR" as const;

/** A booking as the customer sees it after verified access. No internal data. */
export interface PublicBookingView {
  reference: string;
  status: BookingStatus;
  customerName: string;
  mobileMasked: string;
  pickupCityName: string;
  dropLocation: string;
  /** ISO-8601 UTC instant */
  pickupAt: string;
  vehicleName: string;
  quotationAmount: number | null;
  currency: typeof CURRENCY;
  /** Customer-visible message from the team (e.g. quotation details, reason). */
  customerNote: string | null;
  createdAt: string;
  timeline: { status: BookingStatus; at: string }[];
}

export interface CreateBookingResult {
  reference: string;
  status: BookingStatus;
  /** Opaque, expiring, single-booking access token. Show once, keep in browser. */
  accessToken: string;
  accessExpiresAt: string;
  booking: PublicBookingView;
  /** True when the idempotency key had already been used. */
  duplicate: boolean;
}

export interface DashboardStats {
  generatedAt: string;
  totals: {
    total: number;
    today: number;
    upcoming: number;
    pending: number;
    under_review: number;
    quotation_provided: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    rejected: number;
  };
  recent: AdminBookingSummary[];
  upcomingPickups: AdminBookingSummary[];
  monthly: { month: string; count: number }[];
  byVehicle: { id: string; name: string; count: number }[];
  byCity: { id: string; name: string; count: number }[];
  /** Window used for monthly / demand charts */
  windowDays: number;
}

export interface AdminBookingSummary {
  id: string;
  reference: string;
  customerName: string;
  pickupCityName: string;
  vehicleName: string;
  status: BookingStatus;
  pickupAt: string;
  createdAt: string;
}
