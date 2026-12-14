import { ArrowRight } from "lucide-react";
import { useBookingShortcut } from "@/hooks/useBookingShortcut";
import { Link } from "react-router";

export function CtaBand() {
  const { bookGeneral } = useBookingShortcut();
  return (
    <section aria-labelledby="cta-title" className="section">
      <div className="container-page">
        <div className="on-dark relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-navy-soft px-6 py-12 text-center shadow-lift sm:px-12 sm:py-16">
          <div aria-hidden="true" className="absolute -right-10 -top-16 -z-10 size-72 rounded-full bg-gold/20 blur-3xl" />
          <h2 id="cta-title" className="mx-auto max-w-2xl text-3xl font-extrabold text-white sm:text-4xl">
            Ready to plan your journey?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-white/75">Send your booking request in a minute. Our team will review it and get back to you with availability and a quotation.</p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <button type="button" onClick={bookGeneral} className="btn btn-primary btn-lg">
              Book Your Ride <ArrowRight aria-hidden="true" className="size-5" />
            </button>
            <Link to="/contact" className="btn btn-outline btn-lg">
              Contact Us
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
