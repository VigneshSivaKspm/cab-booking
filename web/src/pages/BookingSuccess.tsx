import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import * as m from "motion/react-m";
import { Check, Copy, Home, MessageCircle, Phone, Printer, Search } from "lucide-react";
import type { CreateBookingResult } from "@shared";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { useSettings } from "@/hooks/useSettings";
import { displayPhone, telHref } from "@/config/business";
import { trackingLink } from "@/lib/bookingAccess";
import { useSeo } from "@/lib/seo";
import { track } from "@/lib/analytics";
import { whatsappUrl } from "@/lib/whatsapp";

function readResult(stateResult: unknown): CreateBookingResult | null {
  if (stateResult) return stateResult as CreateBookingResult;
  try {
    const raw = sessionStorage.getItem("cab.last.v1");
    return raw ? (JSON.parse(raw) as CreateBookingResult) : null;
  } catch {
    return null;
  }
}

export default function BookingSuccess() {
  const { state } = useLocation();
  const { brandName, siteUrl, settings, hasPhone, hasWhatsapp, hasEmail } = useSettings();
  const result = useMemo(() => readResult((state as { result?: unknown } | null)?.result), [state]);
  const [copied, setCopied] = useState(false);
  useSeo({ title: `Booking Request Received | ${brandName}`, description: "Your booking request has been received.", path: "/booking-success", noindex: true }, siteUrl);
  useEffect(() => document.getElementById("success-title")?.focus(), []);

  if (!result) {
    return (
      <section className="section">
        <div className="container-page max-w-xl text-center">
          <h1 className="text-3xl font-extrabold">No recent booking found</h1>
          <p className="mt-3 text-muted">If you have just submitted a request, please use the Track Booking page with your booking reference.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/track" className="btn btn-dark">
              Track Booking
            </Link>
            <Link to="/book" className="btn btn-outline">
              Book Your Ride
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const b = result.booking;
  const link = trackingLink(b.reference, result.accessToken);
  const supportMsg = `Hello, I submitted booking request ${b.reference}. Please share an update.`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy your secure tracking link:", link);
    }
  }

  return (
    <section className="section">
      <div className="container-page max-w-3xl">
        <div className="print-card card overflow-hidden">
          <div className="on-dark relative bg-navy px-6 py-10 text-center sm:px-10">
            <m.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="mx-auto grid size-20 place-items-center rounded-full bg-gold/15 ring-8 ring-gold/10">
              <svg viewBox="0 0 52 52" className="size-12" aria-hidden="true">
                <circle cx="26" cy="26" r="24" fill="none" stroke="var(--brand-gold)" strokeWidth="3" />
                <m.path d="M15 27l8 8 15-17" fill="none" stroke="var(--brand-gold)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.25, ease: "easeOut" }} />
              </svg>
            </m.div>
            <h1 id="success-title" tabIndex={-1} className="mt-5 text-2xl font-extrabold text-white outline-none sm:text-3xl">
              Your Booking Request Has Been Received!
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-white/80">Our team will review your travel requirements and contact you regarding availability and pricing.</p>
          </div>

          <div className="px-5 py-6 sm:px-10">
            <p className="mb-2 rounded-xl bg-gold-tint px-4 py-3 text-sm text-navy">
              <strong>Please save your booking reference.</strong> This is a request — it becomes a confirmed reservation only after our team confirms it.
            </p>
            <BookingSummary booking={b} />
          </div>

          <div className="no-print border-t border-line bg-surface px-5 py-6 sm:px-10">
            <div className="grid gap-3 sm:grid-cols-2">
              <Link to={`/track#ref=${encodeURIComponent(b.reference)}&t=${encodeURIComponent(result.accessToken)}`} onClick={() => track("booking_tracking_initiated", { source: "success_page" })} className="btn btn-blue">
                <Search aria-hidden="true" className="size-4" /> Track Booking
              </Link>
              <Link to="/" className="btn btn-outline">
                <Home aria-hidden="true" className="size-4" /> Return to Home
              </Link>
              <button type="button" className="btn btn-outline" onClick={() => window.print()}>
                <Printer aria-hidden="true" className="size-4" /> Print Booking Summary
              </button>
              <button type="button" className="btn btn-outline" onClick={copy}>
                {copied ? <Check aria-hidden="true" className="size-4 text-emerald-700" /> : <Copy aria-hidden="true" className="size-4" />} {copied ? "Link copied" : "Copy secure tracking link"}
              </button>
            </div>
            {(hasPhone || hasWhatsapp || hasEmail) && (
              <div className="mt-5 border-t border-line pt-5">
                <p className="text-sm font-bold text-navy">Contact Support</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {hasPhone && (
                    <a className="btn btn-dark" href={telHref(settings.contact.phone)} onClick={() => track("contact_cta_clicked", { source: "success_page" })}>
                      <Phone aria-hidden="true" className="size-4" /> {displayPhone(settings.contact.phone)}
                    </a>
                  )}
                  {hasWhatsapp && (
                    <a className="btn btn-outline" target="_blank" rel="noopener noreferrer" href={whatsappUrl(settings.contact.whatsapp, supportMsg)} onClick={() => track("whatsapp_cta_clicked", { source: "success_page" })}>
                      <MessageCircle aria-hidden="true" className="size-4 text-green-700" /> WhatsApp
                    </a>
                  )}
                  {hasEmail && (
                    <a className="btn btn-outline" href={`mailto:${settings.contact.email}?subject=${encodeURIComponent(`Booking ${b.reference}`)}`}>
                      Email us
                    </a>
                  )}
                </div>
              </div>
            )}
            <p className="mt-5 text-xs text-muted">The secure tracking link lets you view this booking without an OTP. Anyone with the link can view it, so share it carefully. It expires on {new Date(result.accessExpiresAt).toLocaleDateString("en-IN")}.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
