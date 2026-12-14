import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router";
import { draftStore } from "@/lib/draftStore";

/**
 * Presets booking-form values from anywhere on the site and brings the form
 * into view: on the home page it scrolls to the hero form, elsewhere it opens /book.
 */
export function useBookingShortcut() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const go = useCallback(
    (preset: { vehicleId?: string; pickupCityId?: string }) => {
      draftStore.preset(preset);
      const form = document.getElementById("booking-form");
      if (pathname === "/" && form) {
        form.scrollIntoView({ behavior: "smooth", block: "start" });
        window.setTimeout(() => form.querySelector<HTMLElement>("input")?.focus({ preventScroll: true }), 500);
      } else {
        navigate("/book");
        window.scrollTo({ top: 0 });
      }
    },
    [navigate, pathname],
  );

  return {
    bookVehicle: (vehicleId: string) => go({ vehicleId }),
    bookCity: (pickupCityId: string) => go({ pickupCityId }),
    bookGeneral: () => go({}),
  };
}
