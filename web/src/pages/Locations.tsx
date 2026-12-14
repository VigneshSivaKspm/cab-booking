import { PageHeader } from "@/components/layout/PageHeader";
import { LocationsSection } from "@/components/home/LocationsSection";
import { CtaBand } from "@/components/home/CtaBand";
import { useSettings } from "@/hooks/useSettings";
import { breadcrumbLd, useSeo } from "@/lib/seo";
import { PICKUP_CITIES } from "@shared";

export default function Locations() {
  const { brandName, siteUrl } = useSettings();
  useSeo(
    {
      title: `Service Locations – 35 Pickup Cities in Tamil Nadu | ${brandName}`,
      description: "Cab and group vehicle pickups from 35 cities in Tamil Nadu and Puducherry, including Chennai, Coimbatore, Madurai, Trichy and Salem. Request a booking.",
      path: "/locations",
      jsonLd: breadcrumbLd([{ name: "Home", path: "/" }, { name: "Service Locations", path: "/locations" }], siteUrl),
    },
    siteUrl,
  );
  return (
    <>
      <PageHeader title="Service Locations" intro={`Pickups are available from ${PICKUP_CITIES.length} cities across Tamil Nadu and Puducherry.`} crumbs={[{ name: "Service Locations", path: "/locations" }]} />
      <LocationsSection standalone />
      <CtaBand />
    </>
  );
}
