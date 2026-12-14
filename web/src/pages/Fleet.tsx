import { PageHeader } from "@/components/layout/PageHeader";
import { FleetSection } from "@/components/home/FleetSection";
import { CtaBand } from "@/components/home/CtaBand";
import { useSettings } from "@/hooks/useSettings";
import { breadcrumbLd, useSeo } from "@/lib/seo";
import { PICKUP_CITIES } from "@shared";

export default function Fleet() {
  const { brandName, siteUrl, vehicles, settings } = useSettings();
  useSeo(
    {
      title: `Our Fleet – Urbania, Innova Crysta & Coaches | ${brandName}`,
      description: "Explore six vehicle categories: Force Urbania, Tempo Traveller A/C, Innova Crysta, Swift/Etios, A/C Sleeper Bus and Volvo Bus. Request a booking in minutes.",
      path: "/fleet",
      jsonLd: [
        breadcrumbLd([{ name: "Home", path: "/" }, { name: "Our Fleet", path: "/fleet" }], siteUrl),
        {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Vehicle categories available for booking requests",
          itemListElement: vehicles.map((v, i) => ({ "@type": "ListItem", position: i + 1, name: v.name, description: v.displayDescription })),
        },
        ...(settings.companyName.trim()
          ? [{
              "@context": "https://schema.org",
              "@type": "Service",
              serviceType: "Passenger vehicle booking",
              provider: { "@type": "Organization", name: brandName },
              areaServed: PICKUP_CITIES.map((c) => ({ "@type": "City", name: c.name })),
            }]
          : []),
      ],
    },
    siteUrl,
  );
  return (
    <>
      <PageHeader title="Our Fleet" intro="Six vehicle categories for individual riders, families and large groups. Pick one and request your booking." crumbs={[{ name: "Our Fleet", path: "/fleet" }]} />
      <FleetSection heading={false} />
      <div className="container-page -mt-6 pb-4">
        <p className="mx-auto max-w-2xl text-center text-sm text-muted">Seating capacity and amenities are shown only after they have been verified by our team. Vehicle availability is confirmed for each booking request.</p>
      </div>
      <CtaBand />
    </>
  );
}
