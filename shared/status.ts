export const BOOKING_STATUSES = [
  "pending",
  "under_review",
  "quotation_provided",
  "confirmed",
  "completed",
  "cancelled",
  "rejected",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Pending Confirmation",
  under_review: "Under Review",
  quotation_provided: "Quotation Provided",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

/** Short admin-facing label */
export const STATUS_SHORT_LABELS: Record<BookingStatus, string> = {
  pending: "Pending",
  under_review: "Under Review",
  quotation_provided: "Quoted",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

/**
 * Allowed status transitions. Anything not listed is rejected by the server.
 * Terminal states: completed, cancelled, rejected.
 */
export const STATUS_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ["under_review", "quotation_provided", "rejected", "cancelled"],
  under_review: ["quotation_provided", "rejected", "cancelled"],
  quotation_provided: ["under_review", "confirmed", "rejected", "cancelled"],
  confirmed: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  rejected: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function isTerminalStatus(status: BookingStatus): boolean {
  return STATUS_TRANSITIONS[status].length === 0;
}

export function isBookingStatus(value: unknown): value is BookingStatus {
  return typeof value === "string" && (BOOKING_STATUSES as readonly string[]).includes(value);
}

/** Customer-facing timeline steps for the happy path. */
export const TIMELINE_STEPS: readonly { status: BookingStatus; label: string }[] = [
  { status: "pending", label: "Request Received" },
  { status: "under_review", label: "Under Review" },
  { status: "quotation_provided", label: "Quotation Provided" },
  { status: "confirmed", label: "Confirmed" },
  { status: "completed", label: "Completed" },
];

export const STAFF_ROLES = ["owner", "admin", "viewer"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** Which roles may perform which privileged operation. */
export const ROLE_PERMISSIONS = {
  readBookings: ["owner", "admin", "viewer"],
  manageBookings: ["owner", "admin"],
  manageFleet: ["owner", "admin"],
  manageSettings: ["owner"],
  readAudit: ["owner", "admin"],
} as const satisfies Record<string, readonly StaffRole[]>;

export type Permission = keyof typeof ROLE_PERMISSIONS;

export function roleCan(role: unknown, permission: Permission): boolean {
  return (
    typeof role === "string" && (ROLE_PERMISSIONS[permission] as readonly string[]).includes(role)
  );
}
