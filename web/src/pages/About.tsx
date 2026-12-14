import { Link } from "react-router";
import { CheckCircle2 } from "lucide-react";
import { PICKUP_CITIES, VEHICLE_CATEGORIES } from "@shared";
import { PageHeader } from "@/components/layout/PageHeader";
import { WhyChoose } from "@/components/home/WhyChoose";
import { CtaBand } from "@/components/home/CtaBand";
import { useSettings } from "@/hooks/useSettings";
import { breadcrumbLd, useSeo } from "@/lib/seo";

export default function About() {
  const { brandName, siteUrl, settings } = useSettings();
  useSeo(
    {
      title: `About Us | ${brandName}`,
      description: `Learn how ${brandName} handles cab and group transportation booking requests across Tamil Nadu and Puducherry.`,
      path: "/about",
      jsonLd: breadcrumbLd([{ name: "Home", path: "/" }, { name: "About Us", path: "/about" }], siteUrl),
    },
    siteUrl,
  );
  const approved = settings.claims.filter((c) => c.approved && c.text.trim());
  return (
    <>
      <PageHeader title="About Us" intro="A simpler way to request cab and group transportation across Tamil Nadu and Puducherry." crumbs={[{ name: "About Us", path: "/about" }]} />
      <section className="section">
        <div className="container-page grid gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div className="prose-custom space-y-4 text-[17px] leading-relaxed text-ink">
            <h2 className="text-2xl font-extrabold">What we do</h2>
            <p>
              {brandName} lets you request a vehicle for individual rides and group journeys. You tell us where you are starting from, where you want to go and when — and our team reviews every request personally.
            </p>
            <p>
              Instead of showing automatic fares, we prepare a quotation based on your actual travel requirements. Your booking is confirmed only after you have seen the quotation and our team has confirmed availability.
            </p>
            <h2 className="pt-4 text-2xl font-extrabold">How we work</h2>
            <ul className="space-y-3">
              {[
                `Pickups start from ${PICKUP_CITIES.length} approved cities across Tamil Nadu and Puducherry.`,
                "Your destination can be any city, address, airport, railway station, hotel or landmark; we confirm whether it can be served.",
                `Choose from ${VEHICLE_CATEGORIES.length} vehicle categories to suit your group.`,
                "No online payment is needed to submit a booking request.",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <CheckCircle2 aria-hidden="true" className="mt-1 size-5 shrink-0 text-blue" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            {approved.length > 0 && (
              <>
                <h2 className="pt-4 text-2xl font-extrabold">Verified highlights</h2>
                <ul className="list-disc space-y-1 pl-5">
                  {approved.map((c) => (
                    <li key={c.id}>{c.text}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <aside className="card h-fit p-6">
            <h2 className="text-lg font-extrabold">Questions before you book?</h2>
            <p className="mt-2 text-sm text-muted">Read our answers to common questions or send us a message.</p>
            <div className="mt-5 grid gap-3">
              <Link to="/faq" className="btn btn-outline">
                Read the FAQ
              </Link>
              <Link to="/contact" className="btn btn-dark">
                Contact Us
              </Link>
            </div>
          </aside>
        </div>
      </section>
      <WhyChoose />
      <CtaBand />
    </>
  );
}
