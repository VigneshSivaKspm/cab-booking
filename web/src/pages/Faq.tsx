import { Link } from "react-router";
import { ChevronDown } from "lucide-react";
import { PICKUP_CITIES } from "@shared";
import { PageHeader } from "@/components/layout/PageHeader";
import { useSettings } from "@/hooks/useSettings";
import { breadcrumbLd, useSeo } from "@/lib/seo";
import type { ReactNode } from "react";

interface Item {
  q: string;
  a: string;
  rich?: ReactNode;
}

const ITEMS: Item[] = [
  { q: "How do I request a booking?", a: "Fill in the booking form with your name, mobile number, pickup city, destination, pickup date and time, and choose a vehicle. Review your details and submit the request. You will receive a unique booking reference straight away." },
  { q: "Do I need to pay online?", a: "No. No online payment is required to submit a booking request." },
  { q: "Is my booking confirmed as soon as I submit it?", a: "No. Submitting the form creates a booking request with the status “Pending Confirmation”. Your reservation is confirmed only after our team has checked availability, shared a quotation and confirmed it with you." },
  { q: "How will I know the price?", a: "We do not show automatic fares. Our team prepares a quotation based on your actual travel requirements and contacts you. You can also see the quotation on the Track Booking page once it has been provided." },
  { q: `Which cities can I be picked up from?`, a: `Pickups are available from ${PICKUP_CITIES.length} approved cities across Tamil Nadu and Puducherry. See the Service Locations page for the full list. Pickups from other locations cannot be requested.` },
  { q: "Can I travel to any destination?", a: "You can enter any destination — a city, address, airport, railway station, hotel or landmark. Whether a destination can be served is confirmed by our team when they review your request." },
  { q: "Which vehicles can I choose from?", a: "Force Urbania, Tempo Traveller A/C, Innova Crysta, Swift / Etios, A/C Sleeper Bus and Volvo Bus. Availability is confirmed for each request." },
  { q: "How can I track my booking?", a: "Use the Track Booking page with your booking reference. For your privacy we verify access before showing booking details: use the secure link shown after you book, or verify with a one-time code sent to your mobile number when that service is available.", rich: <>Open <Link to="/track" className="font-semibold text-blue underline">Track Booking</Link> to check your status.</> },
  { q: "Can I change or cancel my booking?", a: "Please contact us as early as possible with your booking reference. Cancellation terms are described on our Cancellation Policy page.", rich: <>See the <Link to="/cancellation-policy" className="font-semibold text-blue underline">Cancellation Policy</Link>.</> },
  { q: "What happens to my personal information?", a: "We collect only what is needed to handle your request. Read our Privacy Policy for details.", rich: <>See the <Link to="/privacy-policy" className="font-semibold text-blue underline">Privacy Policy</Link>.</> },
];

export default function Faq() {
  const { brandName, siteUrl } = useSettings();
  useSeo(
    {
      title: `Frequently Asked Questions | ${brandName}`,
      description: "Answers about booking requests, quotations, pickup cities, destinations, vehicles, tracking and cancellations.",
      path: "/faq",
      jsonLd: [
        breadcrumbLd([{ name: "Home", path: "/" }, { name: "FAQ", path: "/faq" }], siteUrl),
        { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: ITEMS.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })) },
      ],
    },
    siteUrl,
  );
  return (
    <>
      <PageHeader title="Frequently Asked Questions" intro="Quick answers about booking, quotations and tracking." crumbs={[{ name: "FAQ", path: "/faq" }]} />
      <section className="section">
        <div className="container-page max-w-3xl">
          <div className="space-y-3">
            {ITEMS.map((it) => (
              <details key={it.q} className="group card open:shadow-lift">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-[--radius-card] px-5 py-3 text-left font-display text-base font-bold text-navy marker:hidden [&::-webkit-details-marker]:hidden">
                  {it.q}
                  <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-5 pb-5 text-[15px] leading-relaxed text-ink">
                  <p>{it.a}</p>
                  {it.rich && <p className="mt-2">{it.rich}</p>}
                </div>
              </details>
            ))}
          </div>
          <p className="mt-8 text-center text-muted">
            Still have a question? <Link to="/contact" className="font-semibold text-blue underline">Contact us</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
