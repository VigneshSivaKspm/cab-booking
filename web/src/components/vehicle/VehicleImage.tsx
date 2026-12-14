import type { VehicleId } from "@shared";
import type { VehicleView } from "@/hooks/useSettings";
import { VehicleArt } from "./VehicleArt";

/** Admin-uploaded photo when available, otherwise the built-in illustration. */
export function VehicleImage({ vehicle, className, eager = false, decorative = false }: { vehicle: Pick<VehicleView, "id" | "name" | "imageUrl">; className?: string; eager?: boolean; decorative?: boolean }) {
  if (vehicle.imageUrl) {
    return (
      <img
        src={vehicle.imageUrl}
        alt={decorative ? "" : `${vehicle.name} vehicle`}
        width={640}
        height={360}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className={`${className ?? ""} object-cover`}
      />
    );
  }
  return <VehicleArt id={vehicle.id as VehicleId} className={className} />;
}
