/**
 * Vehicle photos, by category id.
 *
 * VEHICLE_PHOTOS: small copies for cards, thumbnails and the booking form. Every file in
 * src/assets/vehicles named after a category id is picked up.
 * HERO_PHOTOS: the large pictures behind the home page headline, served from web/public.
 */
import type { VehicleId } from "@shared";

const files = import.meta.glob("../assets/vehicles/*.{jpg,jpeg,png,webp,avif}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export const VEHICLE_PHOTOS: Partial<Record<string, string>> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1).replace(/\.\w+$/, ""), url]),
);

export const HERO_PHOTOS: Record<VehicleId, string> = {
  "force-urbania": "/01-force-urbania.webp",
  "tempo-traveller-ac": "/02-tempo-traveller-ac.webp",
  "innova-crysta": "/03-toyota-innova-crysta.webp",
  "swift-etios": "/04-swift-dzire-etios.webp",
  "ac-sleeper-bus": "/05-ac-sleeper-bus.webp",
  "volvo-bus": "/06-volvo-bus.webp",
};
