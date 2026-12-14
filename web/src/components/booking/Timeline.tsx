import { BookingStatus, PublicBookingView, TIMELINE_STEPS } from "@shared";
import { Check, X } from "lucide-react";
import { fmtDateTimeIst, cx } from "@/lib/format";

/** Booking progress. Alternative outcomes (cancelled / rejected) replace the remaining steps. */
export function Timeline({ booking }: { booking: PublicBookingView }) {
  const at = new Map<BookingStatus, string>();
  booking.timeline.forEach((t) => at.set(t.status, t.at));
  const failed = booking.status === "cancelled" || booking.status === "rejected";
  const reached = TIMELINE_STEPS.filter((s) => at.has(s.status)).map((s) => s.status);
  const currentIdx = failed ? -1 : TIMELINE_STEPS.findIndex((s) => s.status === booking.status);

  const steps = failed ? TIMELINE_STEPS.filter((s) => reached.includes(s.status)) : TIMELINE_STEPS;
  return (
    <ol className="relative space-y-0" aria-label="Booking progress">
      {steps.map((s, i) => {
        const done = failed ? true : i <= currentIdx;
        const current = !failed && i === currentIdx;
        const time = at.get(s.status);
        return (
          <li key={s.status} className="relative flex gap-4 pb-7 last:pb-0" aria-current={current ? "step" : undefined}>
            {(i < steps.length - 1 || failed) && <span aria-hidden="true" className={cx("absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5", done && (failed || i < currentIdx) ? "bg-blue" : "bg-line-strong")} />}
            <span className={cx("relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 text-xs font-bold", done ? "border-blue bg-blue text-white" : "border-line-strong bg-white text-muted", current && "ring-4 ring-blue/20")}>
              {done ? <Check aria-hidden="true" className="size-4" strokeWidth={3} /> : i + 1}
            </span>
            <div className="pt-1">
              <p className={cx("text-sm font-bold", done ? "text-navy" : "text-muted")}>
                {s.label}
                <span className="sr-only">{done ? (current ? " — current step" : " — completed") : " — not yet reached"}</span>
              </p>
              {time && <p className="text-xs text-muted">{fmtDateTimeIst(time)}</p>}
            </div>
          </li>
        );
      })}
      {failed && (
        <li className="relative flex gap-4" aria-current="step">
          <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 border-red-600 bg-red-600 text-white ring-4 ring-red-600/15">
            <X aria-hidden="true" className="size-4" strokeWidth={3} />
          </span>
          <div className="pt-1">
            <p className="text-sm font-bold text-red-800">{booking.status === "cancelled" ? "Cancelled" : "Rejected"}</p>
            {at.get(booking.status) && <p className="text-xs text-muted">{fmtDateTimeIst(at.get(booking.status)!)}</p>}
            {booking.customerNote && <p className="mt-1 text-sm text-ink">{booking.customerNote}</p>}
          </div>
        </li>
      )}
    </ol>
  );
}
