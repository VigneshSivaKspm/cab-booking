/**
 * The six approved vehicle categories. Additional categories require
 * explicit written authorisation from the business owner.
 *
 * Seating capacity, amenities and availability are intentionally NOT
 * stored here: they must be verified by the business and entered from the
 * admin panel (Fleet Management) before they are shown to customers.
 */

export const VEHICLE_IDS = [
  "force-urbania",
  "tempo-traveller-ac",
  "innova-crysta",
  "swift-etios",
  "ac-sleeper-bus",
  "volvo-bus",
] as const;

export type VehicleId = (typeof VEHICLE_IDS)[number];

export interface VehicleCategory {
  readonly id: VehicleId;
  readonly name: string;
  /** Short card tagline */
  readonly title: string;
  readonly description: string;
  /** Short "best for" line used in the booking form card */
  readonly suitableFor: string;
  readonly order: number;
}

export const VEHICLE_CATEGORIES: readonly VehicleCategory[] = Object.freeze([
  {
    id: "force-urbania",
    name: "Force Urbania",
    title: "Premium Group Travel",
    description:
      "A refined travel option for family gatherings, corporate journeys, and group trips.",
    suitableFor: "Family gatherings, corporate journeys, group trips",
    order: 1,
  },
  {
    id: "tempo-traveller-ac",
    name: "Tempo Traveller A/C",
    title: "Comfortable Group Journeys",
    description:
      "A practical transportation option for family outings, tours, and group travel requirements.",
    suitableFor: "Family outings, tours, group travel",
    order: 2,
  },
  {
    id: "innova-crysta",
    name: "Innova Crysta",
    title: "Premium Family Travel",
    description:
      "A versatile vehicle option for business trips, family journeys, and outstation travel.",
    suitableFor: "Business trips, family journeys, outstation travel",
    order: 3,
  },
  {
    id: "swift-etios",
    name: "Swift / Etios",
    title: "Convenient Everyday Travel",
    description:
      "A practical vehicle category for individual passengers, small groups, and everyday journeys.",
    suitableFor: "Individual passengers, small groups, everyday journeys",
    order: 4,
  },
  {
    id: "ac-sleeper-bus",
    name: "A/C Sleeper Bus",
    title: "Relaxed Long-Distance Travel",
    description:
      "An ideal category for customers seeking group transportation for extended and overnight journeys, subject to availability.",
    suitableFor: "Extended and overnight group journeys",
    order: 5,
  },
  {
    id: "volvo-bus",
    name: "Volvo Bus",
    title: "Premium Coach Travel",
    description:
      "A sophisticated group transportation option for corporate events, organized tours, and long-distance journeys.",
    suitableFor: "Corporate events, organised tours, long-distance journeys",
    order: 6,
  },
]);

const BY_ID: ReadonlyMap<string, VehicleCategory> = new Map(VEHICLE_CATEGORIES.map((v) => [v.id, v]));

export function isVehicleId(value: unknown): value is VehicleId {
  return typeof value === "string" && BY_ID.has(value);
}

export function getVehicleCategory(id: string): VehicleCategory | undefined {
  return BY_ID.get(id);
}

export function getVehicleName(id: string): string {
  const v = BY_ID.get(id);
  if (!v) throw new Error("Unknown vehicle category id");
  return v.name;
}
