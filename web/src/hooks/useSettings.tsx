import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { getPickupCity, VEHICLE_CATEGORIES, VehicleCategory, VehicleDoc, PublicSettings } from "@shared";
import { BRAND_FALLBACK_NAME, DEFAULT_SETTINGS, isUsablePhone, mergeSettings } from "@/config/business";
import { applyTheme } from "@/config/theme";
import { env, firebaseConfigured } from "@/config/env";
import { VEHICLE_PHOTOS } from "@/config/vehiclePhotos";
import { configureAnalytics } from "@/lib/analytics";
import { restGetDoc, restListDocs } from "@/lib/firestoreRest";

export interface VehicleView extends VehicleCategory {
  imageUrl: string;
  /** Only present once verified by the business and entered in Fleet Management */
  seatingCapacity: number | null;
  amenities: string[];
  available: boolean;
  /** Admin-configured description overrides the default when set */
  displayDescription: string;
}

interface SettingsCtx {
  settings: PublicSettings;
  vehicles: VehicleView[];
  brandName: string;
  siteUrl: string;
  hasPhone: boolean;
  hasWhatsapp: boolean;
  hasEmail: boolean;
  hasAddress: boolean;
  loaded: boolean;
}

const Ctx = createContext<SettingsCtx | null>(null);

function buildVehicles(docs: Map<string, VehicleDoc>): VehicleView[] {
  return VEHICLE_CATEGORIES.map((v) => {
    const d = docs.get(v.id);
    return {
      ...v,
      imageUrl: d?.imageUrl || VEHICLE_PHOTOS[v.id] || "",
      seatingCapacity: d?.seatingCapacity ?? null,
      amenities: d?.amenities ?? [],
      available: d?.available ?? true,
      displayDescription: d?.description || v.description,
      order: d?.displayOrder ?? v.order,
    };
  }).sort((a, b) => a.order - b.order);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [remote, setRemote] = useState<Partial<PublicSettings> | undefined>();
  const [vehicleDocs, setVehicleDocs] = useState<Map<string, VehicleDoc>>(new Map());
  const [loaded, setLoaded] = useState(false);

  // Fetch dynamic settings after first paint so they never delay LCP.
  useEffect(() => {
    if (!firebaseConfigured) {
      setLoaded(true);
      return;
    }
    let cancelled = false;
    const run = async () => {
      try {
        const [pub, veh] = await Promise.all([restGetDoc("business_settings/public"), restListDocs("vehicles")]);
        if (cancelled) return;
        if (pub) setRemote(pub as unknown as Partial<PublicSettings>);
        const map = new Map<string, VehicleDoc>();
        veh.forEach((d) => map.set(d.id, d.data as unknown as VehicleDoc));
        setVehicleDocs(map);
      } catch {
        /* defaults remain — the site works without remote settings */
      } finally {
        if (!cancelled) setLoaded(true);
      }
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(run);
    else setTimeout(run, 200);
    return () => {
      cancelled = true;
    };
  }, []);

  const settings = useMemo(() => mergeSettings(DEFAULT_SETTINGS, remote), [remote]);

  useEffect(() => {
    applyTheme(settings.colors);
  }, [settings.colors]);

  useEffect(() => {
    configureAnalytics(settings.analytics);
  }, [settings.analytics]);

  const value = useMemo<SettingsCtx>(
    () => ({
      settings,
      vehicles: buildVehicles(vehicleDocs),
      brandName: settings.companyName.trim() || BRAND_FALLBACK_NAME,
      siteUrl: (settings.seo.siteUrl || env.siteUrl).replace(/\/$/, ""),
      hasPhone: isUsablePhone(settings.contact.phone),
      hasWhatsapp: isUsablePhone(settings.contact.whatsapp),
      hasEmail: !!settings.contact.email,
      hasAddress: !!settings.contact.address.trim(),
      loaded,
    }),
    [settings, vehicleDocs, loaded],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings(): SettingsCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSettings must be used inside <SettingsProvider>");
  return v;
}

export { getPickupCity };
