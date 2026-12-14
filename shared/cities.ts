/**
 * PROTECTED CONFIGURATION — APPROVED PICKUP CITIES
 * ------------------------------------------------------------------
 * These 35 cities are the ONLY authorised pickup locations.
 * This file is the single source of truth for the website, the Cloud
 * Functions, Firestore-facing admin tools and any future mobile app.
 *
 * Do NOT add, remove or rename a city without explicit written
 * authorisation from the business owner. Changing this list requires a
 * code change, a version bump below and a new deployment — it is
 * deliberately NOT editable from the admin panel or from Firestore.
 *
 * City ids are stable identifiers. Never reuse or change an id; the
 * display name may be corrected without breaking stored bookings.
 */

export const PICKUP_CITY_LIST_VERSION = "2026-12-12.1";

export const UNAUTHORIZED_CITY_MESSAGE =
  "Pickup service is currently available only in our listed service cities. Please select an available pickup location.";

export interface PickupCity {
  /** Stable machine identifier (never changes). */
  readonly id: string;
  /** Customer-facing display name. */
  readonly name: string;
}

const RAW_CITIES = [
  ["chennai", "Chennai"],
  ["kanchipuram", "Kanchipuram"],
  ["vellore", "Vellore"],
  ["hosur", "Hosur"],
  ["krishnagiri", "Krishnagiri"],
  ["dharmapuri", "Dharmapuri"],
  ["tiruvannamalai", "Tiruvannamalai"],
  ["villupuram", "Villupuram"],
  ["cuddalore", "Cuddalore"],
  ["puducherry", "Puducherry"],
  ["salem", "Salem"],
  ["namakkal", "Namakkal"],
  ["tiruchengode", "Tiruchengode"],
  ["gobichettipalayam", "Gobichettipalayam"],
  ["erode", "Erode"],
  ["karur", "Karur"],
  ["tiruppur", "Tiruppur"],
  ["coimbatore", "Coimbatore"],
  ["pollachi", "Pollachi"],
  ["palani", "Palani"],
  ["dindigul", "Dindigul"],
  ["kodaikanal", "Kodaikanal"],
  ["ooty", "Ooty"],
  ["trichy", "Trichy"],
  ["thanjavur", "Thanjavur"],
  ["pudukkottai", "Pudukkottai"],
  ["madurai", "Madurai"],
  ["tirunelveli", "Tirunelveli"],
  ["thoothukudi", "Thoothukudi"],
  ["tiruchendur", "Tiruchendur"],
  ["rameswaram", "Rameswaram"],
  ["nagercoil", "Nagercoil"],
  ["kanyakumari", "Kanyakumari"],
  ["kumbakonam", "Kumbakonam"],
  ["chidambaram", "Chidambaram"],
] as const;

export const PICKUP_CITIES: readonly PickupCity[] = Object.freeze(
  RAW_CITIES.map(([id, name]) => Object.freeze({ id, name })),
);

export type PickupCityId = (typeof RAW_CITIES)[number][0];

export const PICKUP_CITY_IDS: readonly PickupCityId[] = Object.freeze(
  RAW_CITIES.map(([id]) => id),
) as readonly PickupCityId[];

const BY_ID: ReadonlyMap<string, PickupCity> = new Map(PICKUP_CITIES.map((c) => [c.id, c]));

export function isApprovedPickupCityId(value: unknown): value is PickupCityId {
  return typeof value === "string" && BY_ID.has(value);
}

export function getPickupCity(id: string): PickupCity | undefined {
  return BY_ID.get(id);
}

/** Resolve the authoritative display name from a (validated) id. */
export function getPickupCityName(id: string): string {
  const city = BY_ID.get(id);
  if (!city) throw new Error("Unapproved pickup city id");
  return city.name;
}
