import * as m from "motion/react-m";
import { CarFront, CheckCircle2, ClipboardList, Send } from "lucide-react";

const STEPS = [
  { icon: ClipboardList, title: "Enter Your Journey Details", text: "Tell us your pickup city, destination, date and time." },
  { icon: CarFront, title: "Choose Your Vehicle", text: "Pick the vehicle category that suits your group." },
  { icon: Send, title: "Submit Your Booking Request", text: "Review your details and send the request — no payment needed." },
  { icon: CheckCircle2, title: "Receive Confirmation from Our Team", text: "We check availability, share a quotation and confirm with you." },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="section bg-white">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">How It Works</p>
          <h2 id="how-title" className="mt-2 text-3xl font-extrabold sm:text-4xl">
            Four simple steps
          </h2>
        </div>
        <ol className="relative mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-8 hidden border-t-2 border-dashed border-line-strong lg:block" />
          {STEPS.map((s, i) => (
            <m.li key={s.title} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.35, delay: i * 0.07 }} className="relative text-center">
              <span className="relative z-10 mx-auto grid size-16 place-items-center rounded-2xl bg-navy text-gold shadow-lift ring-4 ring-white">
                <s.icon aria-hidden="true" className="size-7" />
                <span className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full bg-gold text-xs font-extrabold text-navy ring-2 ring-white">{i + 1}</span>
              </span>
              <h3 className="mt-5 text-base font-extrabold">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-[16rem] text-sm leading-relaxed text-muted">{s.text}</p>
            </m.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
