import { Link } from "react-router";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { displayPhone, telHref } from "@/config/business";
import { track } from "@/lib/analytics";
import { buildEnquiryMessage, whatsappUrl } from "@/lib/whatsapp";
import { Logo } from "./Logo";

const SOCIAL: { key: "facebook" | "instagram" | "youtube" | "x" | "linkedin"; label: string }[] = [
  { key: "facebook", label: "Facebook" },
  { key: "instagram", label: "Instagram" },
  { key: "youtube", label: "YouTube" },
  { key: "x", label: "X (Twitter)" },
  { key: "linkedin", label: "LinkedIn" },
];

export function Footer() {
  const { settings, brandName, hasPhone, hasWhatsapp, hasEmail, hasAddress } = useSettings();
  const c = settings.contact;
  const socials = SOCIAL.filter((s) => settings.social[s.key]);
  return (
    <footer className="on-dark bg-navy pb-24 text-white/80 md:pb-0">
      <div className="container-page grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo onDark />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">{settings.tagline || "Cab and group transportation booking requests across Tamil Nadu and Puducherry."}</p>
          {socials.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Social media">
              {socials.map((s) => (
                <li key={s.key}>
                  <a href={settings.social[s.key]} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <nav aria-label="Explore">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white">Explore</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {[
              ["/book", "Book Your Ride"],
              ["/fleet", "Our Fleet"],
              ["/locations", "Service Locations"],
              ["/about", "About Us"],
              ["/contact", "Contact Us"],
              ["/faq", "FAQ"],
              ["/attach-your-vehicle", "Attach Your Vehicle"],
            ].map(([to, label]) => (
              <li key={to}>
                <Link to={to} className="hover:text-gold hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white">Policies</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {[
              ["/privacy-policy", "Privacy Policy"],
              ["/terms-and-conditions", "Terms & Conditions"],
              ["/cancellation-policy", "Cancellation Policy"],
              ["/booking-quotation-policy", "Booking & Quotation Policy"],
            ].map(([to, label]) => (
              <li key={to}>
                <Link to={to} className="hover:text-gold hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white">Contact</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {hasPhone && (
              <li className="flex gap-2.5">
                <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
                <a href={telHref(c.phone)} className="hover:text-gold">
                  {displayPhone(c.phone)}
                </a>
              </li>
            )}
            {hasWhatsapp && (
              <li className="flex gap-2.5">
                <MessageCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
                <a
                  href={whatsappUrl(c.whatsapp, buildEnquiryMessage({}))}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track("whatsapp_cta_clicked", { source: "footer" })}
                  aria-label={`WhatsApp ${displayPhone(c.whatsapp)} (opens in a new tab)`}
                  className="hover:text-gold"
                >
                  WhatsApp: {displayPhone(c.whatsapp)}
                </a>
              </li>
            )}
            {hasEmail && (
              <li className="flex gap-2.5">
                <Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
                <a href={`mailto:${c.email}`} className="break-all hover:text-gold">
                  {c.email}
                </a>
              </li>
            )}
            {hasAddress && (
              <li className="flex gap-2.5">
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
                <span className="whitespace-pre-line">{c.address}</span>
              </li>
            )}
            {c.hours && (
              <li className="flex gap-2.5">
                <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />
                <span className="whitespace-pre-line">{c.hours}</span>
              </li>
            )}
            {!hasPhone && !hasWhatsapp && !hasEmail && !hasAddress && <li>Use the <Link to="/contact" className="font-semibold text-gold underline">contact form</Link> or submit a booking request and we will get back to you.</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {brandName}. All rights reserved.
          </p>
          <p>Booking requests are subject to availability and confirmation by our team.</p>
        </div>
      </div>
    </footer>
  );
}
