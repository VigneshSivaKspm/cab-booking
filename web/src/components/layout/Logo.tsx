import { Link } from "react-router";
import { Car } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";

export function Logo({ onDark = false }: { onDark?: boolean }) {
  const { settings, brandName } = useSettings();
  return (
    <Link to="/" aria-label={`${brandName} — home`} className="flex items-center gap-2.5 rounded-lg">
      {settings.logoUrl ? (
        <img src={settings.logoUrl} alt="" width={40} height={40} className="size-10 rounded-lg object-contain" />
      ) : (
        <span className="grid size-10 place-items-center rounded-xl bg-navy text-gold shadow-sm ring-1 ring-white/10">
          <Car aria-hidden="true" className="size-[22px]" strokeWidth={2.2} />
        </span>
      )}
      <span className={`font-display text-[17px] font-extrabold leading-none tracking-tight ${onDark ? "text-white" : "text-navy"}`}>{brandName}</span>
    </Link>
  );
}
