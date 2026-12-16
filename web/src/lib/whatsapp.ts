import { waDigits } from "@/config/business";
import type { Draft } from "./draftStore";
import { getPickupCity, getVehicleCategory, formatDateStringIN, formatTimeString12h } from "@shared";

/** Builds the booking-request message from the booking form (complete or partly filled). */
export function buildEnquiryMessage(d: Partial<Draft>): string {
  const city = d.pickupCityId ? getPickupCity(d.pickupCityId)?.name ?? "" : "";
  const vehicle = d.vehicleId ? getVehicleCategory(d.vehicleId)?.name ?? "" : "";
  const date = d.pickupDate ? formatDateStringIN(d.pickupDate) : "";
  const time = d.pickupTime ? `${formatTimeString12h(d.pickupTime)} IST` : "";
  return [
    "Hello, I would like to request a vehicle booking.",
    "",
    `Name: ${d.fullName?.trim() ?? ""}`,
    `Mobile: ${d.mobile?.trim() ?? ""}`,
    `Pickup City: ${city}`,
    `Drop Location: ${d.dropLocation?.trim() ?? ""}`,
    `Pickup Date: ${date}`,
    `Pickup Time: ${time}`,
    `Preferred Vehicle: ${vehicle}`,
    "",
    "Please confirm vehicle availability and provide the quotation.",
  ].join("\n");
}

export interface VehicleApplication {
  name: string;
  email: string;
  mobile: string;
  experienceYears: string;
  licenseNumber: string;
  vehicleId?: string;
  manufactureYear?: string;
}

export function buildApplicationMessage(a: VehicleApplication): string {
  const vehicle = a.vehicleId ? getVehicleCategory(a.vehicleId)?.name : "";
  return [
    "Hello, I would like to attach my vehicle.",
    "",
    `Name: ${a.name}`,
    `E-mail: ${a.email}`,
    `Phone: ${a.mobile}`,
    `Years of Experience: ${a.experienceYears}`,
    `License Number: ${a.licenseNumber}`,
    ...(vehicle ? [`Type of Vehicle: ${vehicle}`] : []),
    ...(a.manufactureYear ? [`Year of Manufacturing: ${a.manufactureYear}`] : []),
  ].join("\n");
}

export function buildContactMessage(c: { name: string; mobile: string; message: string }): string {
  return ["Hello, I have a question.", "", `Name: ${c.name}`, `Mobile: ${c.mobile}`, "", c.message].join("\n");
}

export function whatsappUrl(phone: string, message: string): string {
  return `https://wa.me/${waDigits(phone)}?text=${encodeURIComponent(message)}`;
}

/** Call from a click or submit handler, otherwise the browser may block the new tab. */
export function openWhatsApp(url: string): boolean {
  const win = window.open(url, "_blank", "noopener,noreferrer");
  return win !== null;
}

export const WHATSAPP_UNAVAILABLE = "Sorry, online requests are not available just yet. Please contact us directly.";
