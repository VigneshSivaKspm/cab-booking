import { useMemo, useState } from "react";
import { MapPin, Search, SearchX } from "lucide-react";
import { PICKUP_CITIES } from "@shared";
import { useBookingShortcut } from "@/hooks/useBookingShortcut";

export function LocationsSection({ standalone = false }: { standalone?: boolean }) {
  const [q, setQ] = useState("");
  const { bookCity } = useBookingShortcut();
  const cities = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? PICKUP_CITIES.filter((c) => c.name.toLowerCase().includes(s)) : PICKUP_CITIES;
  }, [q]);

  return (
    <section id="locations" aria-labelledby="loc-title" className={standalone ? "section" : "section bg-white"}>
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          {!standalone && <p className="eyebrow">Service Locations</p>}
          <h2 id="loc-title" className="mt-2 text-3xl font-extrabold sm:text-4xl">
            Connecting You Across {PICKUP_CITIES.length} Pickup Cities
          </h2>
          <p className="mt-3 text-muted">Choose your departure city and plan your next journey with ease.</p>
        </div>

        <div className="mx-auto mt-8 max-w-md">
          <label htmlFor="city-search" className="sr-only">
            Search pickup cities
          </label>
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
            <input id="city-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a pickup city" autoComplete="off" className="input pl-10" />
          </div>
          <p className="mt-2 text-center text-sm text-muted" aria-live="polite">
            {cities.length === 0 ? "No matching city" : `Showing ${cities.length} of ${PICKUP_CITIES.length} cities`}
          </p>
        </div>

        {cities.length === 0 ? (
          <div className="mx-auto mt-6 max-w-md rounded-2xl border border-dashed border-line-strong p-8 text-center text-muted">
            <SearchX aria-hidden="true" className="mx-auto size-8" />
            <p className="mt-2 font-semibold text-navy">We don&apos;t offer pickups from that location.</p>
            <p className="text-sm">Pickups are available only from the {PICKUP_CITIES.length} cities listed here.</p>
          </div>
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {cities.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => bookCity(c.id)}
                  aria-label={`Book a ride from ${c.name}`}
                  className="group flex min-h-14 w-full items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-3 text-left transition hover:border-blue hover:bg-blue-tint hover:shadow-card active:scale-[0.98]"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-blue ring-1 ring-line group-hover:bg-blue group-hover:text-white">
                    <MapPin aria-hidden="true" className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-navy">{c.name}</span>
                    <span className="block text-[11px] text-muted">Book from here</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mx-auto mt-8 max-w-2xl rounded-2xl bg-blue-tint p-5 text-center text-sm text-navy">
          <strong>Service coverage:</strong> pickups start only from the {PICKUP_CITIES.length} cities above. Your <em>drop</em> location can be anywhere — our team confirms whether a destination can be served when they review your request.
        </div>
      </div>
    </section>
  );
}
