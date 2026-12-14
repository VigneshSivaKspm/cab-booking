import { useState } from "react";
import { Link } from "react-router";
import * as m from "motion/react-m";
import { ArrowRight, BadgeCheck, MapPinned, Route } from "lucide-react";
import { PICKUP_CITIES } from "@shared";
import { DEFAULT_HERO } from "@/config/business";
import { useSettings } from "@/hooks/useSettings";
import { BookingForm } from "@/components/booking/BookingForm";
import { VehicleImage } from "@/components/vehicle/VehicleImage";
import { useBookingShortcut } from "@/hooks/useBookingShortcut";

export function Hero() {
  // No entrance fade over already-visible prerendered content: it would flicker and delay LCP.
  const [animateIn] = useState(() => typeof document !== "undefined" && !document.getElementById("root")?.hasAttribute("data-prerendered"));
  const enter = <T extends object>(from: T): T | false => (animateIn ? from : false);
  const { settings, vehicles } = useSettings();
  const { bookVehicle } = useBookingShortcut();
  const headline = settings.homepage.heroHeadline || DEFAULT_HERO.headline;
  const sub = settings.homepage.heroSubtext || DEFAULT_HERO.subtext;
  return (
    <section aria-labelledby="hero-title" className="on-dark relative isolate overflow-hidden bg-navy">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(70rem_36rem_at_100%_-10%,color-mix(in_oklab,var(--brand-blue)_60%,transparent),transparent_70%),radial-gradient(40rem_26rem_at_-10%_110%,color-mix(in_oklab,var(--brand-gold)_22%,transparent),transparent_70%)]" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />

      <div className="container-page grid items-start gap-8 pb-12 pt-8 sm:pt-12 lg:grid-cols-[1fr_minmax(0,34rem)] lg:gap-12 lg:pb-20 lg:pt-16 xl:grid-cols-[1fr_minmax(0,36rem)]">
        <div className="lg:pt-6">
          <m.p initial={enter({ opacity: 0, y: 10 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="eyebrow">
            Tamil Nadu &amp; Puducherry
          </m.p>
          <m.h1 initial={enter({ opacity: 0, y: 14 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.05 }} id="hero-title" className="mt-3 text-[2.1rem] font-extrabold leading-[1.08] text-white sm:text-5xl lg:text-[3.4rem]">
            {headline}
          </m.h1>
          <m.p initial={enter({ opacity: 0, y: 14 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.12 }} className="mt-4 max-w-xl text-base text-white/80 sm:text-lg">
            {sub}
          </m.p>

          <m.div initial={enter({ opacity: 0, y: 14 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.18 }} className="mt-6 hidden flex-wrap gap-3 sm:flex">
            <a
              href="#booking-form"
              className="btn btn-primary btn-lg"
              onClick={(e) => {
                e.preventDefault();
                const f = document.getElementById("booking-form");
                f?.scrollIntoView({ behavior: "smooth", block: "start" });
                window.setTimeout(() => f?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true }), 450);
              }}
            >
              Book Your Ride <ArrowRight aria-hidden="true" className="size-5" />
            </a>
            <Link to="/fleet" className="btn btn-outline btn-lg">
              Explore Our Fleet
            </Link>
          </m.div>

          <ul className="mt-6 hidden gap-x-6 gap-y-3 text-sm font-semibold text-white/90 sm:flex sm:flex-wrap" aria-label="Highlights">
            <li className="flex items-center gap-2">
              <MapPinned aria-hidden="true" className="size-[18px] text-gold" /> {PICKUP_CITIES.length} pickup cities
            </li>
            <li className="flex items-center gap-2">
              <Route aria-hidden="true" className="size-[18px] text-gold" /> Any destination, local or outstation
            </li>
            <li className="flex items-center gap-2">
              <BadgeCheck aria-hidden="true" className="size-[18px] text-gold" /> No online payment to request
            </li>
          </ul>

          {/* Every vehicle category; choosing one selects it in the booking form */}
          <m.ul initial={enter({ opacity: 0, y: 18 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.22 }} aria-label="Our vehicles" className="mt-6 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-3">
            {vehicles.map((v) => (
              <li key={v.id}>
                <button type="button" onClick={() => bookVehicle(v.id)} aria-label={`Choose ${v.name}`} className="group flex h-full w-full flex-col overflow-hidden rounded-2xl bg-white shadow-lift transition hover:-translate-y-0.5 hover:ring-2 hover:ring-gold active:translate-y-0">
                  <span className="block aspect-[16/10] w-full overflow-hidden bg-gradient-to-b from-slate-300 to-slate-100">
                    <VehicleImage vehicle={v} eager className="h-full w-full transition-transform duration-500 group-hover:scale-[1.05]" />
                  </span>
                  <span className="flex flex-1 items-center justify-center px-1.5 py-2 text-center text-[11px] font-bold leading-tight text-navy sm:text-[13px]">{v.name}</span>
                </button>
              </li>
            ))}
          </m.ul>
          <p className="mt-3 text-xs text-white/60">Tap a vehicle to select it.{vehicles.some((v) => !v.imageUrl) && " Illustrative artwork shown."}</p>
        </div>

        <m.div initial={enter({ opacity: 0, y: 18 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
          <BookingForm variant="hero" id="booking-form" />
        </m.div>
      </div>
    </section>
  );
}
