import { useState } from "react";
import { Link } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { IdCard, LucideIcon, Mail, Send, Smartphone, SquareUser, User } from "lucide-react";
import { manufactureYears, partnerApplicationSchema, VEHICLE_CATEGORIES } from "@shared";
import { z } from "zod";
import { PageHeader } from "@/components/layout/PageHeader";
import { Field } from "@/components/ui/Field";
import { useSettings } from "@/hooks/useSettings";
import { WhatsAppHandoff } from "@/components/ui/WhatsAppHandoff";
import { buildApplicationMessage, openWhatsApp, WHATSAPP_UNAVAILABLE, whatsappUrl } from "@/lib/whatsapp";
import { track } from "@/lib/analytics";
import { breadcrumbLd, useSeo } from "@/lib/seo";

const formSchema = partnerApplicationSchema.omit({ website: true, fillMs: true });
type In = z.input<typeof formSchema>;
type Out = z.output<typeof formSchema>;

const TEXT_FIELDS: { name: "name" | "email" | "mobile" | "experienceYears" | "licenseNumber"; label: string; icon: LucideIcon; type: string; autoComplete: string; inputMode?: "numeric" }[] = [
  { name: "name", label: "Name", icon: User, type: "text", autoComplete: "name" },
  { name: "email", label: "E-mail Address", icon: Mail, type: "email", autoComplete: "email" },
  { name: "mobile", label: "Phone", icon: Smartphone, type: "tel", autoComplete: "tel-national", inputMode: "numeric" },
  { name: "experienceYears", label: "Years of Experience", icon: SquareUser, type: "text", autoComplete: "off", inputMode: "numeric" },
  { name: "licenseNumber", label: "License Number", icon: IdCard, type: "text", autoComplete: "off" },
];

export default function AttachVehicle() {
  const { brandName, siteUrl, settings, hasWhatsapp } = useSettings();
  useSeo(
    {
      title: `Attach Your Vehicle | ${brandName}`,
      description: `Drivers and vehicle owners can send their details to ${brandName} to apply to attach a vehicle.`,
      path: "/attach-your-vehicle",
      jsonLd: breadcrumbLd([{ name: "Home", path: "/" }, { name: "Attach Your Vehicle", path: "/attach-your-vehicle" }], siteUrl),
    },
    siteUrl,
  );
  const [sentUrl, setSentUrl] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<In, unknown, Out>({
    resolver: zodResolver(formSchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", mobile: "", experienceYears: "", licenseNumber: "", vehicleId: "", manufactureYear: "", consent: false as unknown as true },
  });

  function onSubmit(v: Out) {
    if (!hasWhatsapp) return setErr(WHATSAPP_UNAVAILABLE);
    setErr(null);
    const url = whatsappUrl(settings.contact.whatsapp, buildApplicationMessage(v));
    track("whatsapp_cta_clicked", { source: "attach_vehicle_form" });
    setBlocked(!openWhatsApp(url));
    setSentUrl(url);
    reset();
  }

  return (
    <>
      <PageHeader title="Attach Your Vehicle" intro="Drivers and vehicle owners: send us your details and our team will review them." crumbs={[{ name: "Attach Your Vehicle", path: "/attach-your-vehicle" }]} />
      <section className="section">
        <div className="container-page max-w-2xl">
          <div className="card relative p-6 sm:p-8">
            {sentUrl ? (
              <WhatsAppHandoff url={sentUrl} blocked={blocked}>
                <button
                  type="button"
                  className="btn btn-dark"
                  onClick={() => {
                    setSentUrl(null);
                    setBlocked(false);
                  }}
                >
                  New application
                </button>
              </WhatsAppHandoff>
            ) : (
              <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4" aria-label="Attach your vehicle">
                {TEXT_FIELDS.map(({ name, label, icon: Icon, ...input }) => (
                  <Field key={name} label={label} required error={errors[name]?.message}>
                    {({ id, describedBy, invalid }) => (
                      <div className="relative">
                        <Icon aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
                        <input id={id} {...input} className="input pl-11" aria-required="true" aria-invalid={invalid || undefined} aria-describedby={describedBy} {...register(name)} />
                      </div>
                    )}
                  </Field>
                ))}
                <Field label="Type of Vehicle" error={errors.vehicleId?.message}>
                  {({ id, describedBy, invalid }) => (
                    <select id={id} className="input" aria-invalid={invalid || undefined} aria-describedby={describedBy} {...register("vehicleId")}>
                      <option value="">Type of vehicle</option>
                      {VEHICLE_CATEGORIES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label="Year of Manufacturing" error={errors.manufactureYear?.message}>
                  {({ id, describedBy, invalid }) => (
                    <select id={id} className="input" aria-invalid={invalid || undefined} aria-describedby={describedBy} {...register("manufactureYear")}>
                      <option value="">Select year</option>
                      {manufactureYears().map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <div>
                  <label className="flex items-start gap-3 text-sm">
                    <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-blue" aria-invalid={errors.consent ? true : undefined} aria-describedby={errors.consent ? "consent-error" : undefined} {...register("consent")} />
                    <span>
                      I agree to send these details, including my license number, on WhatsApp so that my application can be reviewed, as described in the{" "}
                      <Link to="/privacy-policy" className="font-semibold text-blue underline">
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>
                  {errors.consent && (
                    <p id="consent-error" role="alert" className="field-error">
                      {errors.consent.message}
                    </p>
                  )}
                </div>
                {err && (
                  <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-900">
                    {err}
                  </p>
                )}
                <button type="submit" className="btn btn-blue btn-lg w-full">
                  <Send aria-hidden="true" className="size-5" /> Send on WhatsApp
                </button>
                <p className="text-xs text-muted">You can add photos of your vehicle in the same chat.</p>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
