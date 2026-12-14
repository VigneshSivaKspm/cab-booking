import { getConsent } from "./consent";

/**
 * Analytics are OPTIONAL and consent-gated. Nothing is loaded until:
 *   1. the business configures a GA4 / GTM / Meta Pixel id, AND
 *   2. the visitor accepts analytics cookies.
 * Only the whitelisted, non-personal parameters below are ever sent — never
 * names, mobile numbers, addresses or any booking details.
 */
export type AnalyticsEvent =
  | "booking_form_viewed"
  | "booking_form_started"
  | "pickup_city_selected"
  | "vehicle_category_selected"
  | "booking_request_submitted"
  | "whatsapp_cta_clicked"
  | "contact_cta_clicked"
  | "booking_tracking_initiated";

const ALLOWED_PARAMS = new Set(["pickup_city_id", "vehicle_id", "source", "page"]);

interface Ids {
  ga4Id: string;
  gtmId: string;
  metaPixelId: string;
}

let loaded = false;
let ids: Ids = { ga4Id: "", gtmId: "", metaPixelId: "" };

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean };
  }
}

function inject(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

export function configureAnalytics(next: Ids) {
  ids = next;
  syncAnalytics();
}

/** Load third-party scripts only when configured AND consented. */
export function syncAnalytics() {
  if (loaded || getConsent() !== "granted") return;
  const { ga4Id, gtmId, metaPixelId } = ids;
  if (!ga4Id && !gtmId && !metaPixelId) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  if (gtmId) {
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    inject(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`);
  }
  if (ga4Id) {
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", ga4Id, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
    inject(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`);
  }
  if (metaPixelId) {
    const fbq = function (...args: unknown[]) {
      (fbq.queue = fbq.queue || []).push(args);
    } as NonNullable<Window["fbq"]>;
    window.fbq = fbq;
    fbq.loaded = true;
    inject("https://connect.facebook.net/en_US/fbevents.js");
    fbq("init", metaPixelId);
    fbq("track", "PageView");
  }
}

export function track(event: AnalyticsEvent, params: Record<string, string> = {}) {
  if (!loaded || getConsent() !== "granted") return;
  const safe: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) if (ALLOWED_PARAMS.has(k)) safe[k] = String(v).slice(0, 60);
  window.gtag?.("event", event, safe);
  if (ids.gtmId) window.dataLayer?.push({ event, ...safe });
  window.fbq?.("trackCustom", event, safe);
}
