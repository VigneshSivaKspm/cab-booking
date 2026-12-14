import { BadgeCheck, Ban, CheckCheck, CircleDashed, FileText, Hourglass, XCircle } from "lucide-react";
import { BookingStatus, STATUS_LABELS, STATUS_SHORT_LABELS } from "@shared";
import { cx } from "@/lib/format";

const STYLE: Record<BookingStatus, { cls: string; Icon: typeof BadgeCheck }> = {
  pending: { cls: "bg-amber-50 text-amber-900 ring-amber-300", Icon: Hourglass },
  under_review: { cls: "bg-sky-50 text-sky-900 ring-sky-300", Icon: CircleDashed },
  quotation_provided: { cls: "bg-indigo-50 text-indigo-900 ring-indigo-300", Icon: FileText },
  confirmed: { cls: "bg-emerald-50 text-emerald-900 ring-emerald-300", Icon: BadgeCheck },
  completed: { cls: "bg-slate-100 text-slate-800 ring-slate-300", Icon: CheckCheck },
  cancelled: { cls: "bg-red-50 text-red-900 ring-red-300", Icon: Ban },
  rejected: { cls: "bg-rose-50 text-rose-900 ring-rose-300", Icon: XCircle },
};

/** Status is conveyed by icon + text + colour — never colour alone. */
export function StatusBadge({ status, short = false, className }: { status: BookingStatus; short?: boolean; className?: string }) {
  const { cls, Icon } = STYLE[status];
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ring-1", cls, className)}>
      <Icon aria-hidden="true" className="size-3.5" />
      {short ? STATUS_SHORT_LABELS[status] : STATUS_LABELS[status]}
    </span>
  );
}
