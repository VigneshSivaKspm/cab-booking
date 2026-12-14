import * as m from "motion/react-m";
import { Check, Users } from "lucide-react";
import { VehicleView } from "@/hooks/useSettings";
import { useBookingShortcut } from "@/hooks/useBookingShortcut";
import { VehicleImage } from "./VehicleImage";

/** Distinct design treatment per category (panel gradient + accent). */
const TREATMENT: Record<string, { panel: string; chip: string; accent: string }> = {
  "force-urbania": { panel: "from-[#E8EEF9] via-white to-[#F6E7C2]", chip: "bg-gold-tint text-navy", accent: "text-gold-dark" },
  "tempo-traveller-ac": { panel: "from-[#DCE9FB] via-white to-[#EAF1FF]", chip: "bg-blue-tint text-blue-dark", accent: "text-blue" },
  "innova-crysta": { panel: "from-[#E6E9F0] via-white to-[#D8DEE9]", chip: "bg-slate-100 text-slate-700", accent: "text-slate-700" },
  "swift-etios": { panel: "from-[#DFE9FF] via-white to-[#F3F7FF]", chip: "bg-blue-tint text-blue-dark", accent: "text-blue" },
  "ac-sleeper-bus": { panel: "from-[#D5DBF0] via-[#EEF1FA] to-white", chip: "bg-indigo-50 text-indigo-800", accent: "text-indigo-700" },
  "volvo-bus": { panel: "from-white via-[#F2F5FB] to-[#E2E8F4]", chip: "bg-navy/5 text-navy", accent: "text-navy" },
};

export function FleetCard({ vehicle, index = 0 }: { vehicle: VehicleView; index?: number }) {
  const { bookVehicle } = useBookingShortcut();
  const t = TREATMENT[vehicle.id] ?? TREATMENT["volvo-bus"]!;
  return (
    <m.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.35, delay: (index % 3) * 0.06 }}
      whileHover={{ y: -4 }}
      className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-lift"
    >
      <div className={`relative grid aspect-[16/9] place-items-center overflow-hidden bg-gradient-to-br ${t.panel}`}>
        <span className="absolute left-4 top-4 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-navy ring-1 ring-line">{String(vehicle.order).padStart(2, "0")}</span>
        <VehicleImage vehicle={vehicle} className={`${vehicle.imageUrl ? "h-full w-full" : "h-[88%] w-[88%]"} transition-transform duration-500 group-hover:scale-[1.04]`} />
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className={`text-xs font-bold uppercase tracking-[0.12em] ${t.accent}`}>{vehicle.title}</p>
        <h3 className="mt-1.5 text-xl font-extrabold">{vehicle.name}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{vehicle.displayDescription}</p>

        {(vehicle.seatingCapacity || vehicle.amenities.length > 0) && (
          <ul className="mt-4 flex flex-wrap gap-2" aria-label={`${vehicle.name} specifications`}>
            {vehicle.seatingCapacity && (
              <li className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${t.chip}`}>
                <Users aria-hidden="true" className="size-3.5" /> {vehicle.seatingCapacity} seats
              </li>
            )}
            {vehicle.amenities.map((a) => (
              <li key={a} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${t.chip}`}>
                <Check aria-hidden="true" className="size-3.5" /> {a}
              </li>
            ))}
          </ul>
        )}

        <button type="button" disabled={!vehicle.available} onClick={() => bookVehicle(vehicle.id)} className="btn btn-dark mt-5 w-full" aria-label={`Book This Vehicle: ${vehicle.name}`}>
          {vehicle.available ? "Book This Vehicle" : "Currently unavailable"}
        </button>
      </div>
    </m.article>
  );
}
