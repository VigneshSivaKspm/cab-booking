import { useSettings } from "@/hooks/useSettings";
import { absoluteUrl, useSeo } from "@/lib/seo";
import { Hero } from "@/components/home/Hero";
import { FleetSection } from "@/components/home/FleetSection";
import { LocationsSection } from "@/components/home/LocationsSection";
import { UseCases } from "@/components/home/UseCases";
import { HowItWorks } from "@/components/home/HowItWorks";
import { WhyChoose } from "@/components/home/WhyChoose";
import { CtaBand } from "@/components/home/CtaBand";
import { orgJsonLd } from "@/lib/jsonld";

export default function Home() {
  const { brandName, settings, siteUrl } = useSettings();
  useSeo(
    {
      title: settings.seo.siteTitle || `${brandName} – Cab & Group Travel Booking, Tamil Nadu`,
      description: settings.seo.siteDescription || "Book a cab, Urbania, Tempo Traveller, Innova Crysta or coach from 35 pickup cities in Tamil Nadu and Puducherry. No online payment to send a request.",
      path: "/",
      ogImage: settings.seo.ogImageUrl || undefined,
      jsonLd: [
        { "@context": "https://schema.org", "@type": "WebSite", name: brandName, url: absoluteUrl("/", siteUrl) },
        ...orgJsonLd(settings, brandName, siteUrl),
      ],
    },
    siteUrl,
  );
  return (
    <div data-home>
      <Hero />
      <FleetSection />
      <LocationsSection />
      <UseCases />
      <HowItWorks />
      <WhyChoose />
      <CtaBand />
    </div>
  );
}
