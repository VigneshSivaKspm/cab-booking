/**
 * Real vehicle photos. Put a file in src/assets/vehicles named after the category id
 * (for example innova-crysta.jpg) and it replaces the illustration everywhere.
 */
const files = import.meta.glob("../assets/vehicles/*.{jpg,jpeg,png,webp,avif}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export const VEHICLE_PHOTOS: Partial<Record<string, string>> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1).replace(/\.\w+$/, ""), url]),
);
