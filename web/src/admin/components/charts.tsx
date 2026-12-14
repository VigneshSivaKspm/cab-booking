import { BOOKING_STATUSES, BookingStatus, STATUS_SHORT_LABELS } from "@shared";

/** Lightweight, dependency-free charts. Every chart exposes its numbers as text for screen readers. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function ColumnChart({ data, label }: { data: { month: string; count: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const W = 600;
  const H = 200;
  const pad = { t: 22, b: 28, l: 8, r: 8 };
  const bw = (W - pad.l - pad.r) / data.length;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full">
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--color-line-strong)" />
        {data.map((d, i) => {
          const h = ((H - pad.t - pad.b) * d.count) / max;
          const x = pad.l + i * bw + bw * 0.16;
          const mo = Number(d.month.slice(5, 7)) - 1;
          return (
            <g key={d.month}>
              <rect x={x} y={H - pad.b - h} width={bw * 0.68} height={Math.max(h, d.count ? 2 : 0)} rx={4} fill="var(--brand-blue)" />
              {d.count > 0 && (
                <text x={x + bw * 0.34} y={H - pad.b - h - 6} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--brand-navy)">
                  {d.count}
                </text>
              )}
              <text x={x + bw * 0.34} y={H - 9} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
                {MONTHS[mo]}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="sr-only">{data.map((d) => `${MONTHS[Number(d.month.slice(5, 7)) - 1]} ${d.month.slice(0, 4)}: ${d.count}`).join("; ")}</figcaption>
    </figure>
  );
}

export function BarList({ items, empty = "No data yet" }: { items: { id: string; name: string; count: number }[]; empty?: string }) {
  if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  const max = Math.max(...items.map((i) => i.count));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.id}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-semibold text-navy">{i.name}</span>
            <span className="tabular-nums font-bold text-ink">{i.count}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-blue-tint" aria-hidden="true">
            <div className="h-full rounded-full bg-blue" style={{ width: `${Math.max(3, (i.count / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const STATUS_COLORS: Record<BookingStatus, string> = {
  pending: "#D97706",
  under_review: "#0284C7",
  quotation_provided: "#4F46E5",
  confirmed: "#059669",
  completed: "#475569",
  cancelled: "#DC2626",
  rejected: "#9F1239",
};

export function StatusDistribution({ totals }: { totals: Record<BookingStatus, number> }) {
  const sum = BOOKING_STATUSES.reduce((a, s) => a + totals[s], 0);
  if (sum === 0) return <p className="py-6 text-center text-sm text-muted">No bookings yet</p>;
  return (
    <div>
      <div className="flex h-5 overflow-hidden rounded-full bg-line" role="img" aria-label={`Status distribution: ${BOOKING_STATUSES.map((s) => `${STATUS_SHORT_LABELS[s]} ${totals[s]}`).join(", ")}`}>
        {BOOKING_STATUSES.filter((s) => totals[s] > 0).map((s) => (
          <div key={s} style={{ width: `${(totals[s] / sum) * 100}%`, background: STATUS_COLORS[s] }} title={`${STATUS_SHORT_LABELS[s]}: ${totals[s]}`} />
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {BOOKING_STATUSES.map((s) => (
          <li key={s} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="size-3 rounded-sm" style={{ background: STATUS_COLORS[s] }} />
              {STATUS_SHORT_LABELS[s]}
            </span>
            <span className="tabular-nums font-bold">
              {totals[s]} <span className="font-normal text-muted">({Math.round((totals[s] / sum) * 100)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
