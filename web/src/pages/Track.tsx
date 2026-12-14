import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { KeyRound, Loader2, Lock, MessageCircle, Phone, RefreshCw, Search, ShieldCheck, Trash2 } from "lucide-react";
import { bookingReferenceSchema, mobileSchema, otpSchema, PublicBookingView } from "@shared";
import { PageHeader } from "@/components/layout/PageHeader";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { Timeline } from "@/components/booking/Timeline";
import { Field } from "@/components/ui/Field";
import { useSettings } from "@/hooks/useSettings";
import { displayPhone, telHref } from "@/config/business";
import { api, ApiError } from "@/lib/api";
import { forgetAccess, getAccess, listReferences, saveAccess } from "@/lib/bookingAccess";
import { track } from "@/lib/analytics";
import { breadcrumbLd, useSeo } from "@/lib/seo";
import { whatsappUrl } from "@/lib/whatsapp";

type Step = "lookup" | "otp" | "unavailable" | "view";

export default function Track() {
  const { brandName, siteUrl, settings, hasPhone, hasWhatsapp, hasEmail } = useSettings();
  useSeo(
    {
      title: `Track Your Booking | ${brandName}`,
      description: "Check the status of your cab or group transportation booking request securely.",
      path: "/track",
      noindex: true,
      jsonLd: breadcrumbLd([{ name: "Home", path: "/" }, { name: "Track Booking", path: "/track" }], siteUrl),
    },
    siteUrl,
  );

  const [step, setStep] = useState<Step>("lookup");
  const [reference, setReference] = useState("");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [booking, setBooking] = useState<PublicBookingView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<{ reference?: string; mobile?: string; otp?: string }>({});
  const [saved, setSaved] = useState<string[]>([]);

  const refreshSaved = useCallback(() => setSaved(listReferences()), []);
  useEffect(refreshSaved, [refreshSaved]);

  const open = useCallback(
    async (ref: string, token: string) => {
      setBusy(true);
      setError(null);
      try {
        const view = await api.getBookingByToken(ref, token);
        setBooking(view);
        setReference(view.reference);
        setStep("view");
        track("booking_tracking_initiated", { source: "token" });
      } catch (e) {
        forgetAccess(ref);
        refreshSaved();
        setStep("lookup");
        setReference(ref);
        setError(e instanceof ApiError ? e.message : "We couldn't open that booking.");
      } finally {
        setBusy(false);
      }
    },
    [refreshSaved],
  );

  // Secure link: /track#ref=…&t=… (the token lives in the URL fragment, so it is never sent to a server)
  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const ref = h.get("ref");
    const t = h.get("t");
    if (ref && t) {
      saveAccess(ref, t, new Date(Date.now() + 30 * 864e5).toISOString());
      history.replaceState(null, "", window.location.pathname);
      void open(ref, t);
    }
  }, [open]);

  async function onLookup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const r = bookingReferenceSchema.safeParse(reference);
    const m = mobileSchema.safeParse(mobile);
    setFieldErr({ reference: r.success ? undefined : r.error.issues[0]?.message, mobile: m.success ? undefined : m.error.issues[0]?.message });
    if (!r.success || !m.success) return;
    setBusy(true);
    track("booking_tracking_initiated", { source: "form" });
    try {
      const token = getAccess(r.data);
      if (token) {
        await open(r.data, token); // already verified on this device
        return;
      }
      const res = await api.requestTrackingOtp(r.data, m.data);
      setReference(r.data);
      setStep(res.otpAvailable ? "otp" : "unavailable");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const o = otpSchema.safeParse(otp);
    setFieldErr({ otp: o.success ? undefined : o.error.issues[0]?.message });
    if (!o.success) return;
    const m = mobileSchema.safeParse(mobile);
    if (!m.success) return;
    setBusy(true);
    try {
      const res = await api.verifyTrackingOtp(reference, m.data, o.data);
      saveAccess(res.booking.reference, res.accessToken, res.accessExpiresAt);
      refreshSaved();
      setBooking(res.booking);
      setStep("view");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Verification failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const supportMsg = `Hello, I need an update on booking request ${reference}.`;
  const errBox = error && (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-900">
      {error}
    </p>
  );

  return (
    <>
      <PageHeader title="Track Your Booking" intro="Check where your booking request stands. For your privacy, access is verified before details are shown." crumbs={[{ name: "Track Booking", path: "/track" }]} />
      <section className="section">
        <div className="container-page max-w-3xl">
          {step === "view" && booking ? (
            <div className="space-y-6">
              <div className="card p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xl font-extrabold">Booking {booking.reference}</h2>
                  <button type="button" className="btn btn-outline min-h-10" onClick={() => open(booking.reference, getAccess(booking.reference) ?? "")} disabled={busy}>
                    <RefreshCw aria-hidden="true" className={`size-4 ${busy ? "animate-spin" : ""}`} /> Refresh
                  </button>
                </div>
                <div className="mt-4">
                  <BookingSummary booking={booking} />
                </div>
              </div>
              <div className="card p-6 sm:p-8">
                <h2 className="mb-5 text-lg font-extrabold">Progress</h2>
                <Timeline booking={booking} />
                {booking.status === "pending" && <p className="mt-6 rounded-xl bg-gold-tint p-4 text-sm text-navy">Your request has been received. Our team will review it and contact you about availability and pricing.</p>}
                {booking.status === "quotation_provided" && <p className="mt-6 rounded-xl bg-blue-tint p-4 text-sm text-navy">A quotation has been provided. Please contact us to confirm your reservation.</p>}
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setBooking(null);
                    setStep("lookup");
                    setOtp("");
                  }}
                >
                  <Search aria-hidden="true" className="size-4" /> Check another booking
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    forgetAccess(booking.reference);
                    refreshSaved();
                    setBooking(null);
                    setStep("lookup");
                  }}
                >
                  <Trash2 aria-hidden="true" className="size-4" /> Forget this booking on this device
                </button>
              </div>
            </div>
          ) : (
            <div className="card p-6 sm:p-8">
              {step === "lookup" && (
                <form onSubmit={onLookup} noValidate className="space-y-4">
                  <h2 className="flex items-center gap-2 text-xl font-extrabold">
                    <Search aria-hidden="true" className="size-5 text-blue" /> Find your booking
                  </h2>
                  <Field label="Booking Reference" required error={fieldErr.reference} hint="Example: CAB-20261212-A7X9K2">
                    {({ id, describedBy, invalid }) => (
                      <input
                        id={id}
                        className="input font-mono uppercase tracking-wider"
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                        placeholder="CAB-YYYYMMDD-XXXXXX"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        aria-invalid={invalid || undefined}
                        aria-describedby={describedBy}
                      />
                    )}
                  </Field>
                  <Field label="Mobile Number used for the booking" required error={fieldErr.mobile}>
                    {({ id, describedBy, invalid }) => (
                      <input id={id} className="input" type="tel" inputMode="numeric" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="Enter your mobile number" autoComplete="tel-national" aria-invalid={invalid || undefined} aria-describedby={describedBy} />
                    )}
                  </Field>
                  {errBox}
                  <button className="btn btn-blue btn-lg w-full" disabled={busy}>
                    {busy ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <ShieldCheck aria-hidden="true" className="size-5" />} Verify &amp; Continue
                  </button>
                  <p className="flex items-start gap-2 text-xs text-muted">
                    <Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" /> We verify your mobile number before showing any booking details. A booking reference alone never reveals personal information.
                  </p>
                </form>
              )}

              {step === "otp" && (
                <form onSubmit={onVerify} noValidate className="space-y-4">
                  <h2 className="flex items-center gap-2 text-xl font-extrabold">
                    <KeyRound aria-hidden="true" className="size-5 text-blue" /> Enter verification code
                  </h2>
                  <p className="text-sm text-muted">If the details match a booking, we have sent a 6-digit code by SMS to the mobile number you entered. It is valid for 10 minutes.</p>
                  <Field label="6-digit code" required error={fieldErr.otp}>
                    {({ id, describedBy, invalid }) => (
                      <input id={id} className="input text-center font-mono text-2xl tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
                    )}
                  </Field>
                  {errBox}
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <button className="btn btn-blue btn-lg flex-1" disabled={busy}>
                      {busy && <Loader2 aria-hidden="true" className="size-5 animate-spin" />} Verify &amp; View Booking
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-lg"
                      onClick={() => {
                        setStep("lookup");
                        setOtp("");
                        setError(null);
                      }}
                    >
                      Back
                    </button>
                  </div>
                </form>
              )}

              {step === "unavailable" && (
                <div className="space-y-4">
                  <h2 className="text-xl font-extrabold">Online verification isn’t available yet</h2>
                  <p className="text-ink">Mobile OTP verification is not enabled on this site yet, so we can’t show booking details online right now. You can still follow your booking in two ways:</p>
                  <ul className="list-disc space-y-2 pl-5 text-ink">
                    <li>
                      Use the <strong>secure tracking link</strong> shown on the confirmation page right after you booked (open it on the same device, or save it).
                    </li>
                    <li>
                      Contact our team with your booking reference <strong className="font-mono">{reference}</strong> and they will update you.
                    </li>
                  </ul>
                  <div className="flex flex-wrap gap-3 pt-2">
                    {hasPhone && (
                      <a className="btn btn-dark" href={telHref(settings.contact.phone)}>
                        <Phone aria-hidden="true" className="size-4" /> {displayPhone(settings.contact.phone)}
                      </a>
                    )}
                    {hasWhatsapp && (
                      <a className="btn btn-outline" target="_blank" rel="noopener noreferrer" href={whatsappUrl(settings.contact.whatsapp, supportMsg)}>
                        <MessageCircle aria-hidden="true" className="size-4 text-green-700" /> WhatsApp
                      </a>
                    )}
                    {hasEmail && (
                      <a className="btn btn-outline" href={`mailto:${settings.contact.email}?subject=${encodeURIComponent(`Booking ${reference}`)}`}>
                        Email us
                      </a>
                    )}
                    {!hasPhone && !hasWhatsapp && !hasEmail && (
                      <Link to="/contact" className="btn btn-dark">
                        Contact Us
                      </Link>
                    )}
                    <button type="button" className="btn btn-ghost" onClick={() => setStep("lookup")}>
                      Back
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {step !== "view" && saved.length > 0 && (
            <div className="card mt-6 p-6">
              <h2 className="text-base font-extrabold">Bookings opened on this device</h2>
              <ul className="mt-3 divide-y divide-line">
                {saved.map((r) => (
                  <li key={r} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="font-mono text-sm font-semibold">{r}</span>
                    <span className="flex gap-2">
                      <button type="button" className="btn btn-outline min-h-10 px-3" onClick={() => open(r, getAccess(r) ?? "")} disabled={busy}>
                        View
                      </button>
                      <button
                        type="button"
                        aria-label={`Forget ${r}`}
                        className="btn btn-ghost min-h-10 px-3"
                        onClick={() => {
                          forgetAccess(r);
                          refreshSaved();
                        }}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
