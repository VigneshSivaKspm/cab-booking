import { waDigits } from "@/config/business";
import type { Draft } from "./draftStore";
import { getPickupCity, getVehicleCategory, formatDateStringIN, formatTimeString12h } from "@shared";

/** Builds the booking-enquiry message. Used only after an explicit user click. */
export function buildEnquiryMessage(d: Partial<Draft>): string {
  const city = d.pickupCityId ? getPickupCity(d.pickupCityId)?.name ?? "" : "";
  const vehicle = d.vehicleId ? getVehicleCategory(d.vehicleId)?.name ?? "" : "";
  const date = d.pickupDate ? formatDateStringIN(d.pickupDate) : "";
  const time = d.pickupTime ? formatTimeString12h(d.pickupTime) : "";
  return [
    "Hello, I would like to enquire about a vehicle booking.",
    "",
    `Name: ${d.fullName?.trim() ?? ""}`,
    `Pickup City: ${city}`,
    `Drop Location: ${d.dropLocation?.trim() ?? ""}`,
    `Pickup Date: ${date}`,
    `Pickup Time: ${time}`,
    `Preferred Vehicle: ${vehicle}`,
    "",
    "Please confirm vehicle availability and provide the quotation.",
  ].join("\n");
}

export function whatsappUrl(phone: string, message: string): string {
  return `https://wa.me/${waDigits(phone)}?text=${encodeURIComponent(message)}`;
}
