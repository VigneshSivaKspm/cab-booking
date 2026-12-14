import { useRef, useState } from "react";
import { Link } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Clock, Loader2, Mail, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { enquirySchema } from "@shared";
import { z } from "zod";
import { PageHeader } from "@/components/layout/PageHeader";
import { Field } from "@/components/ui/Field";
import { useSettings } from "@/hooks/useSettings";
import { displayPhone, telHref } from "@/config/business";
import { api, ApiError } from "@/lib/api";
import { track } from "@/lib/analytics";
import { breadcrumbLd, useSeo } from "@/lib/seo";
import { buildEnquiryMessage, whatsappUrl } from "@/lib/whatsapp";

const formSchema = enquirySchema.pick({ name: true, mobile: true, message: true });
type In = z.input<typeof formSchema>;
type Out = z.output<typeof formSchema>;

export default function Contact() {
  const { brandName, siteUrl, settings, hasPhone, hasWhatsapp, hasEmail, hasAddress } = useSettings();
  useSeo(
    {
      title: `Contact Us | ${brandName}`,
      description: `Contact ${brandName} about cab and group vehicle bookings in Tamil Nadu and Puducherry.`,
      path: "/contact",
      jsonLd: breadcrumbLd([{ name: "Home", path: "/" }, { name: "Contact Us", path: "/contact" }], siteUrl),
    },
    siteUrl,
  );
  const c = settings.contact;
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const opened = useRef(Date.now());
  const trap = useRef<HTMLInputElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<In, unknown, Out>({ resolver: zodResolver(formSchema), mode: "onTouched" });

  async function onSubmit(v: Out) {
    setBusy(true);
    setErr(null);
    try {
      await api.submitEnquiry({ ...v, fillMs: Date.now() - opened.current, website: trap.current?.value ?? "" });
      setSent(true);
      reset();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const hasAny = hasPhone || hasWhatsapp || hasEmail || hasAddress || !!c.hours;
  return (
    <>
      <PageHeader title="Contact Us" intro="Questions about a booking or a journey you are planning? We’re happy to help." crumbs={[{ name: "Contact Us", path: "/contact" }]} />
      <section className="section">
        <div className="container-page grid gap-8 lg:grid-cols-[1fr_1.15fr]">
          <div className="space-y-4">
            <h2 className="text-2xl font-extrabold">Get in touch</h2>
            {hasAny ? (
              <ul className="card divide-y divide-line">
                {hasPhone && (
                  <li className="flex items-start gap-4 p-5">
                    <Phone aria-hidden="true" className="mt-1 size-5 text-blue" />
                    <div>
                      <p className="text-sm text-muted">Call us</p>
                      <a href={telHref(c.phone)} onClick={() => track("contact_cta_clicked", { source: "contact_page" })} className="text-lg font-bold text-navy hover:underline">
                        {displayPhone(c.phone)}
                      </a>
                    </div>
                  </li>
                )}
                {hasWhatsapp && (
                  <li className="flex items-start gap-4 p-5">
                    <MessageCircle aria-hidden="true" className="mt-1 size-5 text-green-700" />
                    <div>
                      <p className="text-sm text-muted">WhatsApp</p>
                      <a href={whatsappUrl(c.whatsapp, buildEnquiryMessage({}))} target="_blank" rel="noopener noreferrer" onClick={() => track("whatsapp_cta_clicked", { source: "contact_page" })} className="text-lg font-bold text-navy hover:underline">
                        Chat on WhatsApp
                      </a>
                    </div>
                  </li>
                )}
                {hasEmail && (
                  <li className="flex items-start gap-4 p-5">
                    <Mail aria-hidden="true" className="mt-1 size-5 text-blue" />
                    <div className="min-w-0">
                      <p className="text-sm text-muted">Email</p>
                      <a href={`mailto:${c.email}`} className="break-all text-lg font-bold text-navy hover:underline">
                        {c.email}
                      </a>
                    </div>
                  </li>
                )}
                {hasAddress && (
                  <li className="flex items-start gap-4 p-5">
                    <MapPin aria-hidden="true" className="mt-1 size-5 text-blue" />
                    <div>
                      <p className="text-sm text-muted">Office address</p>
                      <p className="whitespace-pre-line font-semibold text-navy">{c.address}</p>
                    </div>
                  </li>
                )}
                {c.hours && (
                  <li className="flex items-start gap-4 p-5">
                    <Clock aria-hidden="true" className="mt-1 size-5 text-blue" />
                    <div>
                      <p className="text-sm text-muted">Business hours</p>
                      <p className="whitespace-pre-line font-semibold text-navy">{c.hours}</p>
                    </div>
                  </li>
                )}
              </ul>
            ) : (
              <div className="card p-6 text-sm text-muted">
                Send us a message using the form and we will get back to you. You can also{" "}
                <Link to="/book" className="font-semibold text-blue underline">
                  submit a booking request
                </Link>
                .
              </div>
            )}
          </div>

          <div className="card relative p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold">Send us a message</h2>
            {sent ? (
              <div role="status" className="mt-5 rounded-2xl bg-emerald-50 p-5 text-emerald-900">
                <CheckCircle2 aria-hidden="true" className="size-7" />
                <p className="mt-2 font-bold">Thank you — your message has been received.</p>
                <p className="mt-1 text-sm">Our team will get back to you on the mobile number you provided.</p>
                <button type="button" className="btn btn-outline mt-4" onClick={() => setSent(false)}>
                  Send another message
                </button>
              </div>
            ) : (
              <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
                <Field label="Full Name" required error={errors.name?.message}>
                  {({ id, describedBy, invalid }) => <input id={id} className="input" autoComplete="name" placeholder="Enter your full name" aria-invalid={invalid || undefined} aria-describedby={describedBy} {...register("name")} />}
                </Field>
                <Field label="Mobile Number" required error={errors.mobile?.message}>
                  {({ id, describedBy, invalid }) => <input id={id} className="input" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="Enter your mobile number" aria-invalid={invalid || undefined} aria-describedby={describedBy} {...register("mobile")} />}
                </Field>
                <Field label="Message" required error={errors.message?.message} hint="Please don’t include payment or ID card details.">
                  {({ id, describedBy, invalid }) => <textarea id={id} rows={5} maxLength={1500} className="input min-h-32 py-3" placeholder="How can we help?" aria-invalid={invalid || undefined} aria-describedby={describedBy} {...register("message")} />}
                </Field>
                <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                  <label>
                    Website <input ref={trap} type="text" tabIndex={-1} autoComplete="off" />
                  </label>
                </div>
                {err && (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-900">
                    {err}
                  </p>
                )}
                <button type="submit" className="btn btn-blue btn-lg w-full" disabled={busy}>
                  {busy ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <Send aria-hidden="true" className="size-5" />} Send Message
                </button>
                <p className="text-xs text-muted">
                  By sending this message you agree to our{" "}
                  <Link to="/privacy-policy" className="underline">
                    Privacy Policy
                  </Link>
                  .
                </p>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
