import { useRef, useState } from "react";
import { Link } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, IdCard, Loader2, LucideIcon, Mail, Send, Smartphone, SquareUser, User } from "lucide-react";
import { manufactureYears, partnerApplicationSchema, VEHICLE_CATEGORIES } from "@shared";
import { z } from "zod";
import { PageHeader } from "@/components/layout/PageHeader";
import { Field } from "@/components/ui/Field";
import { useSettings } from "@/hooks/useSettings";
import { api, ApiError } from "@/lib/api";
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
  const { brandName, siteUrl } = useSettings();
  useSeo(
    {
      title: `Attach Your Vehicle | ${brandName}`,
      description: `Drivers and vehicle owners can send their details to ${brandName} to apply to attach a vehicle.`,
      path: "/attach-your-vehicle",
      jsonLd: breadcrumbLd([{ name: "Home", path: "/" }, { name: "Attach Your Vehicle", path: "/attach-your-vehicle" }], siteUrl),
    },
    siteUrl,
  );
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
  } = useForm<In, unknown, Out>({
    resolver: zodResolver(formSchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", mobile: "", experienceYears: "", licenseNumber: "", vehicleId: "", manufactureYear: "", consent: false as unknown as true },
  });

  async function onSubmit(v: Out) {
    setBusy(true);
    setErr(null);
    try {
      await api.submitPartnerApplication({ ...v, fillMs: Date.now() - opened.current, website: trap.current?.value ?? "" });
      setSent(true);
      reset();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Attach Your Vehicle" intro="Drivers and vehicle owners: send us your details and our team will review them." crumbs={[{ name: "Attach Your Vehicle", path: "/attach-your-vehicle" }]} />
      <section className="section">
        <div className="container-page max-w-2xl">
          <div className="card relative p-6 sm:p-8">
            {sent ? (
              <div role="status" className="rounded-2xl bg-emerald-50 p-5 text-emerald-900">
                <CheckCircle2 aria-hidden="true" className="size-7" />
                <p className="mt-2 font-bold">Thank you. Your details have been received.</p>
                <p className="mt-1 text-sm">Our team will review them and contact you if we can take this further.</p>
                <button type="button" className="btn btn-outline mt-4" onClick={() => setSent(false)}>
                  Send another application
                </button>
              </div>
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
                      I agree that these details, including my license number, may be used to review my application, as described in the{" "}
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
                  {busy ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <Send aria-hidden="true" className="size-5" />} Submit
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
