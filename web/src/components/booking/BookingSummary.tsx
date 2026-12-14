import type { PublicBookingView } from "@shared";
import { fmtDateIst, fmtTimeIst, inr } from "@/lib/format";
import { StatusBadge } from "@/components/ui/StatusBadge";

export function BookingSummary({ booking, showQuote = true }: { booking: PublicBookingView; showQuote?: boolean }) {
  const when = new Date(booking.pickupAt);
  const rows: [string, string][] = [
    ["Booking Reference", booking.reference],
    ["Customer Name", booking.customerName],
    ["Mobile Number", booking.mobileMasked],
    ["Pickup City", booking.pickupCityName],
    ["Drop Location", booking.dropLocation],
    ["Pickup Date", fmtDateIst(when)],
    ["Pickup Time", `${fmtTimeIst(when)} IST`],
    ["Selected Vehicle", booking.vehicleName],
  ];
  return (
    <dl className="divide-y divide-line">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-1 gap-0.5 px-1 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
          <dt className="text-sm text-muted">{k}</dt>
          <dd className={`break-words font-semibold text-navy ${k === "Booking Reference" ? "font-mono text-lg tracking-wider" : ""}`}>{v}</dd>
        </div>
      ))}
      <div className="grid grid-cols-1 gap-0.5 px-1 py-3 sm:grid-cols-[11rem_1fr] sm:items-center sm:gap-4">
        <dt className="text-sm text-muted">Current Status</dt>
        <dd>
          <StatusBadge status={booking.status} />
        </dd>
      </div>
      {showQuote && booking.quotationAmount !== null && (
        <div className="grid grid-cols-1 gap-0.5 px-1 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
          <dt className="text-sm text-muted">Quotation</dt>
          <dd className="font-bold text-navy">
            {inr(booking.quotationAmount)}
            {booking.customerNote && <span className="mt-1 block text-sm font-normal text-muted">{booking.customerNote}</span>}
          </dd>
        </div>
      )}
    </dl>
  );
}
