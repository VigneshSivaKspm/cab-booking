import { useId } from "react";
import * as m from "motion/react-m";
import { Check, Users } from "lucide-react";
import { useSettings, VehicleView } from "@/hooks/useSettings";
import { cx } from "@/lib/format";
import { VehicleImage } from "./VehicleImage";

interface Props {
  value: string;
  onChange: (id: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
  /** 2-column grid on wide containers */
  columns?: 1 | 2 | 3;
}

/**
 * Radio-group of the six approved vehicle categories. Uses real radio inputs
 * (keyboard: arrows move, space selects). Nothing is preselected.
 * Capacity / amenities appear ONLY when the business has verified and entered them.
 */
export function VehicleSelector({ value, onChange, onBlur, invalid, describedBy, columns = 2 }: Props) {
  const { vehicles } = useSettings();
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label="Choose your vehicle"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={cx("grid gap-3", columns === 1 && "grid-cols-1", columns === 2 && "grid-cols-1 sm:grid-cols-2", columns === 3 && "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3")}
    >
      {vehicles.map((v) => (
        <VehicleOption key={v.id} v={v} name={name} checked={value === v.id} onChange={() => onChange(v.id)} onBlur={onBlur} />
      ))}
    </div>
  );
}

function VehicleOption({ v, name, checked, onChange, onBlur }: { v: VehicleView; name: string; checked: boolean; onChange: () => void; onBlur?: () => void }) {
  const unavailable = !v.available;
  return (
    <label
      className={cx(
        "group relative flex cursor-pointer items-center gap-3 rounded-2xl border bg-white p-3 transition",
        "has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue/25",
        checked ? "border-blue bg-blue-tint shadow-card ring-1 ring-blue" : "border-line-strong hover:border-navy-line hover:shadow-card",
        unavailable && "cursor-not-allowed opacity-60",
      )}
    >
      <input
        type="radio"
        name={name}
        value={v.id}
        checked={checked}
        disabled={unavailable}
        onChange={onChange}
        onBlur={onBlur}
        className="peer sr-only"
      />
      <m.div
        animate={{ scale: checked ? 1.04 : 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 28 }}
        className="grid h-[60px] w-[84px] shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-b from-white to-surface"
      >
        <VehicleImage vehicle={v} className="h-full w-full" />
      </m.div>
      <div className="min-w-0 flex-1">
        <div className="font-display text-[15px] font-bold leading-tight text-navy">{v.name}</div>
        <div className="mt-0.5 text-xs leading-snug text-muted">{v.suitableFor}</div>
        {(v.seatingCapacity || unavailable) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs font-medium text-navy">
            {v.seatingCapacity ? (
              <span className="inline-flex items-center gap-1">
                <Users aria-hidden="true" className="size-3.5" /> {v.seatingCapacity} seats
              </span>
            ) : null}
            {unavailable && <span className="text-red-700">Currently unavailable</span>}
          </div>
        )}
      </div>
      <span
        aria-hidden="true"
        className={cx("grid size-6 shrink-0 place-items-center rounded-full border-2 transition", checked ? "border-blue bg-blue text-white" : "border-line-strong bg-white")}
      >
        {checked && <Check className="size-3.5" strokeWidth={3.5} />}
      </span>
      {checked && <span className="sr-only">Selected</span>}
    </label>
  );
}
