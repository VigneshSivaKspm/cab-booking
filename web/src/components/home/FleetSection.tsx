import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { FleetCard } from "@/components/vehicle/FleetCard";

export function FleetSection({ heading = true }: { heading?: boolean }) {
  const { vehicles } = useSettings();
  return (
    <section id="fleet" aria-labelledby="fleet-title" className="section">
      <div className="container-page">
        {!heading && <h2 id="fleet-title" className="sr-only">Vehicle categories</h2>}
        {heading && (
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Our Fleet</p>
            <h2 id="fleet-title" className="mt-2 text-3xl font-extrabold sm:text-4xl">
              The right vehicle for every journey
            </h2>
            <p className="mt-3 text-muted">Six vehicle categories, from everyday travel to premium group coaches. Choose one and request your booking.</p>
          </div>
        )}
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v, i) => (
            <FleetCard key={v.id} vehicle={v} index={i} />
          ))}
        </div>
        {heading && (
          <div className="mt-8 text-center">
            <Link to="/fleet" className="btn btn-outline">
              View fleet details <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
