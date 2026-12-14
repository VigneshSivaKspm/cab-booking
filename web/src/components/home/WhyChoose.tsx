import { BadgeCheck, CarFront, HeartHandshake, MapPinned, Route, Sparkles, ReceiptText } from "lucide-react";
import { PICKUP_CITIES, VEHICLE_CATEGORIES } from "@shared";
import { useSettings } from "@/hooks/useSettings";

export function WhyChoose() {
  const { settings } = useSettings();
  const items = [
    { icon: Sparkles, title: "Simple Booking Process", text: "One short form. No account and no online payment needed to submit a request." },
    { icon: CarFront, title: "Multiple Vehicle Categories", text: `${VEHICLE_CATEGORIES.length} vehicle categories, from everyday cars to premium coaches.` },
    { icon: MapPinned, title: `${PICKUP_CITIES.length} Approved Pickup Cities`, text: "Choose from a fixed list of departure cities across Tamil Nadu and Puducherry." },
    { icon: Route, title: "Flexible Destination Requests", text: "Enter any destination. Our team confirms whether it can be served." },
    { icon: HeartHandshake, title: "Dedicated Booking Assistance", text: "Every request is reviewed by our team, who will contact you about availability." },
    { icon: ReceiptText, title: "Transparent Quotation Process", text: "You receive a quotation from our team before anything is confirmed." },
  ];
  const approvedClaims = settings.claims.filter((c) => c.approved && c.text.trim());
  return (
    <section aria-labelledby="why-title" className="on-dark relative isolate overflow-hidden bg-navy py-16 sm:py-20 lg:py-24">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(40rem_20rem_at_10%_0%,color-mix(in_oklab,var(--brand-blue)_40%,transparent),transparent)]" />
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Why Choose Us</p>
          <h2 id="why-title" className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">
            Straightforward, from request to confirmation
          </h2>
        </div>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <li key={it.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition hover:bg-white/[0.07]">
              <span className="grid size-11 place-items-center rounded-xl bg-gold/15 text-gold">
                <it.icon aria-hidden="true" className="size-6" />
              </span>
              <h3 className="mt-4 text-lg font-bold text-white">{it.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-white/70">{it.text}</p>
            </li>
          ))}
        </ul>
        {approvedClaims.length > 0 && (
          <ul className="mt-8 flex flex-wrap justify-center gap-3" aria-label="Verified business highlights">
            {approvedClaims.map((c) => (
              <li key={c.id} className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-2 text-sm font-semibold text-white">
                <BadgeCheck aria-hidden="true" className="size-4 text-gold" /> {c.text}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
