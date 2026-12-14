import * as m from "motion/react-m";
import { Backpack, Briefcase, GraduationCap, Heart, Landmark, Map, Plane, Route, Users, PartyPopper } from "lucide-react";
import { useBookingShortcut } from "@/hooks/useBookingShortcut";

const USE_CASES = [
  { icon: Users, title: "Family Trips", text: "Plan a comfortable journey for the whole family.", tone: "from-amber-100 to-amber-50 text-amber-800" },
  { icon: Briefcase, title: "Corporate Travel", text: "Request vehicles for staff travel and business visits.", tone: "from-slate-200 to-slate-50 text-slate-800" },
  { icon: Heart, title: "Wedding Transportation", text: "Enquire about guest transport for wedding events.", tone: "from-rose-100 to-rose-50 text-rose-800" },
  { icon: Plane, title: "Airport Transfers", text: "Ask for pickups to and from airports.", tone: "from-sky-100 to-sky-50 text-sky-800" },
  { icon: Landmark, title: "Pilgrimage Tours", text: "Plan group visits to temples and pilgrimage sites.", tone: "from-orange-100 to-orange-50 text-orange-800" },
  { icon: GraduationCap, title: "College & Educational Trips", text: "Request transport for study tours and campus trips.", tone: "from-indigo-100 to-indigo-50 text-indigo-800" },
  { icon: Backpack, title: "Group Outings", text: "Get everyone to the same place on the same vehicle.", tone: "from-emerald-100 to-emerald-50 text-emerald-800" },
  { icon: Route, title: "Outstation Journeys", text: "Enquire about long-distance travel from your city.", tone: "from-blue-100 to-blue-50 text-blue-800" },
  { icon: Map, title: "Tourist Transportation", text: "Plan sightseeing journeys with a vehicle for your group.", tone: "from-teal-100 to-teal-50 text-teal-800" },
  { icon: PartyPopper, title: "Event Transportation", text: "Request vehicles for events and functions.", tone: "from-fuchsia-100 to-fuchsia-50 text-fuchsia-800" },
];

export function UseCases() {
  const { bookGeneral } = useBookingShortcut();
  return (
    <section aria-labelledby="uc-title" className="section">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Ways to Travel</p>
          <h2 id="uc-title" className="mt-2 text-3xl font-extrabold sm:text-4xl">
            Whatever the occasion, tell us your plan
          </h2>
          <p className="mt-3 text-muted">Popular reasons customers request a booking. Share your requirements and our team will confirm what is possible.</p>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {USE_CASES.map((u, i) => (
            <m.li key={u.title} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-30px" }} transition={{ duration: 0.3, delay: (i % 5) * 0.04 }}>
              <div className="card flex h-full flex-col p-5 transition hover:-translate-y-1 hover:shadow-lift">
                <span className={`grid size-12 place-items-center rounded-2xl bg-gradient-to-br ${u.tone}`}>
                  <u.icon aria-hidden="true" className="size-6" />
                </span>
                <h3 className="mt-4 text-base font-extrabold">{u.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{u.text}</p>
                <button type="button" onClick={bookGeneral} className="mt-4 text-left text-sm font-bold text-blue hover:underline" aria-label={`Request a booking for ${u.title}`}>
                  Request a booking →
                </button>
              </div>
            </m.li>
          ))}
        </ul>
        <p className="mt-6 text-center text-xs text-muted">Listed purposes are examples of what customers may request; availability is confirmed by our team for each booking.</p>
      </div>
    </section>
  );
}
