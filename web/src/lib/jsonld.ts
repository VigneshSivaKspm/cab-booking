import type { PublicSettings } from "@shared";
import { isUsablePhone } from "@/config/business";
import { absoluteUrl } from "./seo";

/**
 * Organization / LocalBusiness structured data — emitted ONLY from verified,
 * business-supplied values. Nothing is output until a company name exists;
 * LocalBusiness additionally needs a verified address.
 */
export function orgJsonLd(s: PublicSettings, brandName: string, siteUrl: string): Record<string, unknown>[] {
  if (!s.companyName.trim()) return [];
  const sameAs = Object.values(s.social).filter(Boolean);
  const base: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: brandName,
    url: absoluteUrl("/", siteUrl),
    ...(s.logoUrl ? { logo: s.logoUrl } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(isUsablePhone(s.contact.phone) ? { contactPoint: { "@type": "ContactPoint", telephone: s.contact.phone, contactType: "customer service", areaServed: "IN", availableLanguage: ["en", "ta"] } } : {}),
  };
  const out = [base];
  if (s.contact.address.trim()) {
    out.push({
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      name: brandName,
      url: absoluteUrl("/", siteUrl),
      address: { "@type": "PostalAddress", streetAddress: s.contact.address.replace(/\s*\n\s*/g, ", "), addressCountry: "IN" },
      ...(isUsablePhone(s.contact.phone) ? { telephone: s.contact.phone } : {}),
      ...(s.contact.email ? { email: s.contact.email } : {}),
      ...(s.logoUrl ? { image: s.logoUrl } : {}),
    });
  }
  return out;
}
