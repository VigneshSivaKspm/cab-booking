import { KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { formatDateStringIN, isValidDateString, LIMITS, todayInIst } from "@shared";
import { cx } from "@/lib/format";

interface Props {
  id: string;
  value: string; // YYYY-MM-DD
  onChange: (v: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
}

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const pad = (n: number) => String(n).padStart(2, "0");
const toStr = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number) as [number, number, number];
  return { y, m: m - 1, d };
};
const addDays = (s: string, n: number) => {
  const { y, m, d } = parse(s);
  const t = new Date(Date.UTC(y, m, d + n));
  return toStr(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
};

/** Accessible calendar popover. Past dates are disabled; display is DD/MM/YYYY. */
export function DatePicker({ id, value, onChange, onBlur, invalid, describedBy }: Props) {
  const today = todayInIst();
  const max = addDays(today, LIMITS.maxAdvanceDays);
  const [open, setOpen] = useState(false);
  const safeValue = isValidDateString(value) ? value : "";
  const start = safeValue || today;
  const [view, setView] = useState(() => ({ y: parse(start).y, m: parse(start).m }));
  const [focusDay, setFocusDay] = useState(start);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent | TouchEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) dismiss();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open) wrapRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
  }, [open, focusDay, view]);

  function dismiss(returnFocus = false) {
    setOpen(false);
    onBlur?.();
    if (returnFocus) btnRef.current?.focus();
  }

  function openPicker() {
    const s = safeValue || today;
    setView({ y: parse(s).y, m: parse(s).m });
    setFocusDay(s < today ? today : s);
    setOpen(true);
  }

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(view.y, view.m, 1));
    const lead = (first.getUTCDay() + 6) % 7; // Monday-first
    const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
    return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  }, [view]);

  const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(view.y, view.m, 1)));
  const canPrev = toStr(view.y, view.m, 1) > today.slice(0, 8) + "01";
  const canNext = toStr(view.y, view.m + 1, 1) <= max;

  function shiftMonth(delta: number) {
    const t = new Date(Date.UTC(view.y, view.m + delta, 1));
    setView({ y: t.getUTCFullYear(), m: t.getUTCMonth() });
  }

  function moveFocus(next: string) {
    if (next < today || next > max) return;
    const { y, m } = parse(next);
    if (y !== view.y || m !== view.m) setView({ y, m });
    setFocusDay(next);
  }

  function onGridKey(e: KeyboardEvent<HTMLDivElement>) {
    const map: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in map) {
      e.preventDefault();
      moveFocus(addDays(focusDay, map[e.key]!));
    } else if (e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      const { y, m, d } = parse(focusDay);
      const t = new Date(Date.UTC(y, m + (e.key === "PageDown" ? 1 : -1), 1));
      const dim = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
      moveFocus(toStr(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, dim)));
    } else if (e.key === "Escape") {
      e.preventDefault();
      dismiss(true);
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={btnRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => (open ? dismiss() : openPicker())}
        className={cx("input flex items-center justify-between gap-2 text-left", !value && "text-muted")}
      >
        <span className="flex items-center gap-2.5">
          <CalendarDays aria-hidden="true" className="size-[18px] text-muted" />
          <span className={cx(value && "font-medium text-ink")}>{value ? formatDateStringIN(value) : "DD/MM/YYYY"}</span>
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <m.div
            role="dialog"
            aria-label="Choose pickup date"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="absolute left-0 top-full z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-3 shadow-lift"
          >
            <div className="mb-2 flex items-center justify-between">
              <button type="button" aria-label="Previous month" disabled={!canPrev} onClick={() => shiftMonth(-1)} className="grid size-10 place-items-center rounded-lg text-navy hover:bg-navy/5 disabled:opacity-30">
                <ChevronLeft aria-hidden="true" className="size-5" />
              </button>
              <div className="font-display text-sm font-bold text-navy" aria-live="polite">
                {monthLabel}
              </div>
              <button type="button" aria-label="Next month" disabled={!canNext} onClick={() => shiftMonth(1)} className="grid size-10 place-items-center rounded-lg text-navy hover:bg-navy/5 disabled:opacity-30">
                <ChevronRight aria-hidden="true" className="size-5" />
              </button>
            </div>
            <div className="grid grid-cols-7 text-center text-xs font-semibold text-muted" aria-hidden="true">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1" role="grid" aria-label={monthLabel} onKeyDown={onGridKey}>
              {cells.map((d, i) => {
                if (d === null) return <span key={`b${i}`} role="gridcell" />;
                const s = toStr(view.y, view.m, d);
                const disabled = s < today || s > max;
                const selected = s === value;
                const label = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeZone: "UTC" }).format(new Date(Date.UTC(view.y, view.m, d)));
                return (
                  <div key={s} role="gridcell" className="grid place-items-center">
                    <button
                      type="button"
                      data-day={s}
                      tabIndex={s === focusDay ? 0 : -1}
                      disabled={disabled}
                      aria-label={label + (s === today ? " (today)" : "")}
                      aria-pressed={selected}
                      onClick={() => {
                        onChange(s);
                        dismiss(true);
                      }}
                      className={cx(
                        "grid size-10 place-items-center rounded-full text-sm transition",
                        disabled && "cursor-not-allowed text-muted/40 line-through decoration-1",
                        !disabled && !selected && "text-ink hover:bg-blue-tint",
                        s === today && !selected && "font-bold text-blue ring-1 ring-blue/40",
                        selected && "bg-navy font-bold text-white ring-2 ring-gold",
                      )}
                    >
                      {d}
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 border-t border-line pt-2 text-center text-xs text-muted">Dates are in India Standard Time (IST)</p>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
