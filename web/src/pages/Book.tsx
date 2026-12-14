import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { isApprovedPickupCityId, isVehicleId } from "@shared";
import { PageHeader } from "@/components/layout/PageHeader";
import { BookingForm } from "@/components/booking/BookingForm";
import { useSettings } from "@/hooks/useSettings";
import { draftStore } from "@/lib/draftStore";
import { breadcrumbLd, useSeo } from "@/lib/seo";

export default function Book() {
  const { brandName, siteUrl } = useSettings();
  const [params] = useSearchParams();
  useSeo(
    {
      title: `Book Your Ride – Cab & Group Travel Request | ${brandName}`,
      description: "Request a cab, Urbania, Tempo Traveller, Innova Crysta or bus from 35 pickup cities in Tamil Nadu & Puducherry. No online payment required to submit a booking request.",
      path: "/book",
      jsonLd: breadcrumbLd([{ name: "Home", path: "/" }, { name: "Book Your Ride", path: "/book" }], siteUrl),
    },
    siteUrl,
  );

  // Deep links: /book?city=madurai&vehicle=innova-crysta (validated against the approved lists)
  useEffect(() => {
    const city = params.get("city") ?? "";
    const vehicle = params.get("vehicle") ?? "";
    const preset: Record<string, string> = {};
    if (isApprovedPickupCityId(city)) preset.pickupCityId = city;
    if (isVehicleId(vehicle)) preset.vehicleId = vehicle;
    if (Object.keys(preset).length) draftStore.preset(preset);
  }, [params]);

  return (
    <>
      <PageHeader title="Book Your Ride" intro="Share your journey details and our team will confirm availability and send you a quotation." crumbs={[{ name: "Book Your Ride", path: "/book" }]} />
      <div className="container-page py-10 sm:py-14">
        <div className="mx-auto max-w-5xl">
          <BookingForm variant="page" id="booking-form" />
        </div>
      </div>
    </>
  );
}
