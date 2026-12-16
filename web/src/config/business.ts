import type { PublicSettings } from "@shared";
import { DEFAULT_THEME } from "./theme";
import { env } from "./env";

/**
 * BUSINESS CONFIGURATION — single place for business identity & contact data.
 *
 * Nothing here is invented: every contact field is intentionally EMPTY until
 * the business supplies verified details. The site hides any UI that depends
 * on an empty value (call button, WhatsApp button, footer address, etc.).
 * Values can be edited here OR (preferably) by the owner in
 * Admin → Business Settings, which overrides these defaults at runtime.
 */

/** Accepts "98765 43210", "919876543210" or "+91 98765 43210" and returns "+919876543210". */
function toWhatsappNumber(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : `+${digits}`;
}

/** Neutral descriptive wordmark used ONLY while no company name has been supplied. */
export const BRAND_FALLBACK_NAME = "Cab & Group Travel";

export const DEFAULT_SETTINGS: PublicSettings = {
  companyName: "",
  tagline: "",
  logoUrl: "",
  colors: { ...DEFAULT_THEME },
  contact: { phone: "", whatsapp: toWhatsappNumber(env.whatsappNumber), email: "", address: "", hours: "" },
  social: { facebook: "", instagram: "", youtube: "", x: "", linkedin: "" },
  seo: { siteTitle: "", siteDescription: "", ogImageUrl: "", siteUrl: "" },
  homepage: { heroHeadline: "", heroSubtext: "" },
  /** Business claims (experience, ratings, certifications…) — only shown once approved. */
  claims: [],
  legal: {
    privacy: { content: "", approved: false },
    terms: { content: "", approved: false },
    cancellation: { content: "", approved: false },
    quotation: { content: "", approved: false },
  },
  analytics: { ga4Id: "", gtmId: "", metaPixelId: "" },
};

export const DEFAULT_HERO = {
  headline: "Every Journey. Exceptional Comfort.",
  subtext: "From individual rides to group journeys, find the perfect vehicle for your next destination.",
};

export function mergeSettings(base: PublicSettings, over: Partial<PublicSettings> | undefined): PublicSettings {
  if (!over) return base;
  const m = <T extends object>(a: T, b: Partial<T> | undefined): T => ({ ...a, ...(b ?? {}) });
  const contact = m(base.contact, over.contact);
  if (!isUsablePhone(contact.whatsapp) && isUsablePhone(base.contact.whatsapp)) {
    contact.whatsapp = base.contact.whatsapp;
  }
  return {
    ...base,
    ...over,
    colors: m(base.colors, over.colors),
    contact,
    social: m(base.social, over.social),
    seo: m(base.seo, over.seo),
    homepage: m(base.homepage, over.homepage),
    analytics: m(base.analytics, over.analytics),
    claims: over.claims ?? base.claims,
    legal: {
      privacy: m(base.legal.privacy, over.legal?.privacy),
      terms: m(base.legal.terms, over.legal?.terms),
      cancellation: m(base.legal.cancellation, over.legal?.cancellation),
      quotation: m(base.legal.quotation, over.legal?.quotation),
    },
  };
}

/** A phone/WhatsApp value is usable only when it is a plausible E.164 number. */
export const isUsablePhone = (v: string | undefined): v is string => !!v && /^\+\d{8,15}$/.test(v);
export const telHref = (phone: string) => `tel:${phone}`;
export const waDigits = (phone: string) => phone.replace(/\D/g, "");
export function displayPhone(phone: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(phone);
  return m ? `+91 ${m[1]} ${m[2]}` : phone;
}
