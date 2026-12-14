import { useEffect } from "react";
import { Link } from "react-router";
import { useSettings } from "@/hooks/useSettings";
import { setConsent, useConsent } from "@/lib/consent";
import { syncAnalytics } from "@/lib/analytics";

/** Shown only when analytics are configured by the business and the visitor has not chosen yet. */
export function ConsentBanner() {
  const { settings } = useSettings();
  const consent = useConsent();
  const a = settings.analytics;
  const configured = !!(a.ga4Id || a.gtmId || a.metaPixelId);
  useEffect(() => {
    if (consent === "granted") syncAnalytics();
  }, [consent, configured]);
  if (!configured || consent !== "unset") return null;
  return (
    <section aria-label="Cookie consent" className="no-print fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-2xl rounded-2xl border border-line bg-white p-4 shadow-lift md:bottom-5">
      <p className="text-sm text-ink">
        We use optional analytics cookies to understand how the site is used and improve it. They never include your name, mobile number or booking details. See our{" "}
        <Link to="/privacy-policy" className="font-semibold text-blue underline">
          Privacy Policy
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn btn-outline" onClick={() => setConsent("denied")}>
          Decline
        </button>
        <button type="button" className="btn btn-dark" onClick={() => setConsent("granted")}>
          Accept analytics
        </button>
      </div>
    </section>
  );
}
