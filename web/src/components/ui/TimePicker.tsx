import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { cx } from "@/lib/format";

interface Props {
  id: string;
  value: string; // HH:mm (24h) or ""
  onChange: (v: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
}

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

function split(v: string) {
  if (!/^\d{2}:\d{2}$/.test(v)) return { h: "", m: "", p: "" };
  const [H, M] = v.split(":").map(Number) as [number, number];
  return { h: String(H % 12 === 0 ? 12 : H % 12), m: String(M), p: H >= 12 ? "PM" : "AM" };
}

/**
 * Time picker built from three native selects: fully accessible, uses the
 * mobile OS wheel pickers, displays AM/PM and emits a 24-hour "HH:mm" string.
 */
export function TimePicker({ id, value, onChange, onBlur, invalid, describedBy }: Props) {
  const [parts, setParts] = useState(() => split(value));
  useEffect(() => setParts(split(value)), [value]);

  function update(next: Partial<typeof parts>) {
    const p = { ...parts, ...next };
    setParts(p);
    if (p.h && p.m !== "" && p.p) {
      let H = Number(p.h) % 12;
      if (p.p === "PM") H += 12;
      onChange(`${String(H).padStart(2, "0")}:${String(Number(p.m)).padStart(2, "0")}`);
    } else if (value) {
      onChange("");
    }
  }

  const sel = "input appearance-none pr-8 text-center sm:text-left";
  return (
    <div role="group" aria-labelledby={`${id}-lbl`} aria-describedby={describedBy} className="relative flex items-center gap-2" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && onBlur?.()}>
      <span id={`${id}-lbl`} className="sr-only">
        Pickup time
      </span>
      <Clock aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 hidden size-[18px] -translate-y-1/2 text-muted min-[400px]:block" />
      <select id={id} aria-label="Hour" aria-invalid={invalid || undefined} value={parts.h} onChange={(e) => update({ h: e.target.value })} className={cx(sel, "min-[400px]:pl-10", !parts.h && "text-muted")}>
        <option value="">Hr</option>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="font-bold text-muted">
        :
      </span>
      <select aria-label="Minute" aria-invalid={invalid || undefined} value={parts.m} onChange={(e) => update({ m: e.target.value })} className={cx(sel, !parts.m && parts.m !== "0" && "text-muted")}>
        <option value="">Min</option>
        {MINUTES.map((m) => (
          <option key={m} value={m}>
            {String(m).padStart(2, "0")}
          </option>
        ))}
      </select>
      <select aria-label="AM or PM" aria-invalid={invalid || undefined} value={parts.p} onChange={(e) => update({ p: e.target.value })} className={cx(sel, "min-w-[5.2rem]", !parts.p && "text-muted")}>
        <option value="">AM/PM</option>
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
}
