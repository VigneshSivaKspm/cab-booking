import { useEffect, useState } from "react";
import { Link } from "react-router";
import * as m from "motion/react-m";
import { ArrowRight, BadgeCheck, MapPinned, Route } from "lucide-react";
import { PICKUP_CITIES, VehicleId } from "@shared";
import { DEFAULT_HERO } from "@/config/business";
import { HERO_PHOTOS } from "@/config/vehiclePhotos";
import { useSettings } from "@/hooks/useSettings";
import { BookingForm } from "@/components/booking/BookingForm";
import { VehicleImage } from "@/components/vehicle/VehicleImage";
import { cx } from "@/lib/format";

const SLIDE_MS = 2000;

export function Hero() {
  // No entrance fade over already-visible prerendered content: it would flicker and delay LCP.
  const [animateIn] = useState(() => typeof document !== "undefined" && !document.getElementById("root")?.hasAttribute("data-prerendered"));
  const enter = <T extends object>(from: T): T | false => (animateIn ? from : false);
  const { settings, vehicles } = useSettings();
  const headline = settings.homepage.heroHeadline || DEFAULT_HERO.headline;
  const sub = settings.homepage.heroSubtext || DEFAULT_HERO.subtext;

  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(false); // a keyboard user is on the thumbnails
  // Only the first photo loads with the page; each next one is fetched ahead of its turn.
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(() => new Set([0]));
  const [ready, setReady] = useState<ReadonlySet<number>>(() => new Set());
  const count = vehicles.length;
  const next = (active + 1) % count;
  const nextReady = ready.has(next);

  useEffect(() => {
    setLoaded((s) => (s.has(active) && s.has(next) ? s : new Set(s).add(active).add(next)));
  }, [active, next]);

  // Never fades to a photo that has not arrived yet, and stays put for visitors who asked for reduced motion.
  useEffect(() => {
    if (held || !nextReady || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => setActive(next), SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [next, nextReady, held]);

  const toForm = () => {
    const f = document.getElementById("booking-form");
    f?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => f?.querySelector<HTMLElement>("input")?.focus({ preventScroll: true }), 450);
  };

  return (
    <section aria-labelledby="hero-title" className="relative bg-gradient-to-b from-[#cfe5fd] to-surface">
      <div className="relative mx-auto max-w-[120rem] xl:flex xl:min-h-[clamp(42rem,46vw,46rem)] xl:flex-col">
        <div className="relative aspect-[4/3] overflow-hidden sm:aspect-[16/9] lg:aspect-[2.1/1] xl:absolute xl:inset-0 xl:aspect-auto min-[1921px]:[mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
          {vehicles.map((v, i) =>
            loaded.has(i) ? (
              <img
                key={v.id}
                src={HERO_PHOTOS[v.id as VehicleId]}
                alt={i === active ? v.name : ""}
                aria-hidden={i !== active || undefined}
                width={1672}
                height={941}
                fetchPriority={i === 0 ? "high" : "auto"}
                decoding="async"
                onLoad={() => setReady((s) => (s.has(i) ? s : new Set(s).add(i)))}
                className={cx("absolute inset-0 h-full w-full object-cover object-[72%_center] transition-opacity duration-700 xl:object-[right_60%]", i === active ? "opacity-100" : "opacity-0")}
              />
            ) : null,
          )}
          {/* Keeps the headline readable over the sky */}
          <div aria-hidden="true" className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgb(255_255_255/0.95)_0%,rgb(255_255_255/0.82)_28%,rgb(255_255_255/0)_52%)] xl:block" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface to-transparent xl:h-40" />
        </div>

        <div className="container-page relative flex flex-col gap-6 pb-10 pt-4 xl:flex-1 xl:pb-32 xl:pt-14">
          <div className="max-w-2xl xl:max-w-[33rem]">
            <m.p initial={enter({ opacity: 0, y: 10 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="eyebrow">
              Tamil Nadu &amp; Puducherry
            </m.p>
            <m.h1 initial={enter({ opacity: 0, y: 14 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.05 }} id="hero-title" className="mt-3 text-[2.1rem] font-extrabold leading-[1.08] sm:text-5xl">
              {headline}
            </m.h1>
            <m.p initial={enter({ opacity: 0, y: 14 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.12 }} className="mt-4 max-w-xl text-base text-ink sm:text-lg">
              {sub}
            </m.p>

            <m.div initial={enter({ opacity: 0, y: 14 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.18 }} className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              <button type="button" className="btn btn-primary btn-lg px-3 sm:px-6" onClick={toForm}>
                Book Your Ride <ArrowRight aria-hidden="true" className="size-5" />
              </button>
              <Link to="/fleet" className="btn btn-outline btn-lg px-3 sm:px-6">
                Explore Our Fleet
              </Link>
            </m.div>

            <ul className="mt-6 hidden flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-navy sm:flex" aria-label="Highlights">
              <li className="flex items-center gap-2">
                <MapPinned aria-hidden="true" className="size-[18px] text-blue" /> {PICKUP_CITIES.length} pickup cities
              </li>
              <li className="flex items-center gap-2">
                <Route aria-hidden="true" className="size-[18px] text-blue" /> Local or outstation
              </li>
              <li className="flex items-center gap-2">
                <BadgeCheck aria-hidden="true" className="size-[18px] text-blue" /> No online payment to request
              </li>
            </ul>
          </div>

          {/* Above the text on small screens, along the bottom of the photo on wide ones */}
          <div className="order-first xl:order-last xl:mt-auto">
            <ul
              aria-label="Our vehicles"
              className="flex gap-1.5"
              onFocus={(e) => setHeld(e.target.matches(":focus-visible"))}
              onBlur={() => setHeld(false)}
            >
              {vehicles.map((v, i) => (
                <li key={v.id} className="min-w-0 flex-1 xl:w-14 xl:flex-none">
                  <button
                    type="button"
                    onClick={() => setActive(i)}
                    aria-label={`Show ${v.name}`}
                    aria-pressed={i === active}
                    title={v.name}
                    className={cx("block aspect-[16/10] w-full overflow-hidden rounded-lg bg-white shadow-card transition", i === active ? "ring-2 ring-blue ring-offset-2" : "opacity-75 hover:opacity-100")}
                  >
                    <VehicleImage vehicle={v} eager decorative className="h-full w-full" />
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink/70">Vehicle images are illustrative.</p>
          </div>
        </div>
      </div>

      <div className="container-page relative pb-14 xl:-mt-20">
        <m.div initial={enter({ opacity: 0, y: 18 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
          <BookingForm variant="home" id="booking-form" />
        </m.div>
      </div>
    </section>
  );
}
