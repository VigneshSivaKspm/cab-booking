import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, Link } from "react-router";
import { Controller, Resolver, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, ArrowRight, Loader2, MessageCircle, ShieldCheck, WifiOff } from "lucide-react";
import {
  BookingFormData,
  BookingFormValues,
  createBookingFormSchema,
  getPickupCity,
  getVehicleCategory,
  PICKUP_CITIES,
  formatDateStringIN,
  formatTimeString12h,
} from "@shared";
import { Field } from "@/components/ui/Field";
import { Combobox } from "@/components/ui/Combobox";
import { DatePicker } from "@/components/ui/DatePicker";
import { TimePicker } from "@/components/ui/TimePicker";
import { Modal } from "@/components/ui/Modal";
import { VehicleSelector } from "@/components/vehicle/VehicleSelector";
import { useSettings } from "@/hooks/useSettings";
import { api, ApiError } from "@/lib/api";
import { saveAccess } from "@/lib/bookingAccess";
import { track } from "@/lib/analytics";
import { draftStore, useDraft } from "@/lib/draftStore";
import { buildEnquiryMessage, whatsappUrl } from "@/lib/whatsapp";
import { cx } from "@/lib/format";

type FormInput = Omit<BookingFormValues, "acceptedTerms"> & { acceptedTerms: boolean };
const schema = createBookingFormSchema();
const CITY_OPTIONS = PICKUP_CITIES.map((c) => ({ value: c.id, label: c.name }));

interface Props {
  /** "hero": compact card on dark background; "page": roomy layout on the Book page */
  variant?: "hero" | "page";
  id?: string;
}

export function BookingForm({ variant = "hero", id = "booking-form" }: Props) {
  const navigate = useNavigate();
  const { settings, hasWhatsapp } = useSettings();
  const draft = useDraft();
  const [review, setReview] = useState<BookingFormData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ kind: ApiError["kind"]; message: string; reference?: string } | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const started = useRef(false);

  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    getValues,
    formState: { errors, submitCount },
  } = useForm<FormInput, unknown, BookingFormData>({
    resolver: zodResolver(schema) as unknown as Resolver<FormInput, unknown, BookingFormData>,
    mode: "onTouched",
    // Handled below: the built-in option focuses in registration order, not on-screen order.
    shouldFocusError: false,
    defaultValues: draft.values as FormInput,
  });

  // Keep the draft in sync (survives recoverable errors and refreshes).
  useEffect(() => {
    const sub = watch((v) => {
      if (!started.current && (v.fullName || v.mobile || v.dropLocation)) {
        started.current = true;
        track("booking_form_started");
      }
      draftStore.sync(v as Partial<FormInput>);
    });
    return () => sub.unsubscribe();
  }, [watch]);

  useEffect(() => track("booking_form_viewed"), []);

  // After a rejected submit, focus the first invalid control in reading (DOM) order.
  // Runs after the render that applied aria-invalid; a valid submit matches nothing.
  useEffect(() => {
    if (!submitCount) return;
    const el = document.getElementById(id)?.querySelector<HTMLElement>('[aria-invalid="true"]');
    const controls = "input, select, button, textarea";
    (el?.matches(controls) ? el : el?.querySelector<HTMLElement>(controls))?.focus();
  }, [submitCount, id]);

  // Outside presets ("Book This Vehicle", city shortcuts)
  const lastNonce = useRef(draft.presetNonce);
  useEffect(() => {
    if (draft.presetNonce === lastNonce.current) return;
    lastNonce.current = draft.presetNonce;
    (Object.keys(draft.values) as (keyof FormInput)[]).forEach((k) => {
      if (getValues(k) !== draft.values[k as keyof typeof draft.values]) {
        setValue(k, draft.values[k as keyof typeof draft.values] as never, { shouldDirty: true });
      }
    });
  }, [draft, getValues, setValue]);

  const wa = useMemo(() => (hasWhatsapp ? (values: Partial<typeof draft.values>) => whatsappUrl(settings.contact.whatsapp, buildEnquiryMessage(values)) : null), [hasWhatsapp, settings.contact.whatsapp]);

  const onValid = (data: BookingFormData) => {
    setBanner(null);
    setReview(data);
  };

  async function confirm() {
    if (!review) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const result = await api.createBooking({
        fullName: review.fullName,
        mobile: review.mobile,
        pickupCityId: review.pickupCityId,
        dropLocation: review.dropLocation,
        pickupDate: review.pickupDate,
        pickupTime: review.pickupTime,
        vehicleId: review.vehicleId,
        acceptedTerms: true,
        idempotencyKey: draftStore.get().idempotencyKey,
        fillMs: Date.now() - draftStore.get().startedAt,
        website: honeypot.current?.value ?? "",
      });
      track("booking_request_submitted", { pickup_city_id: review.pickupCityId, vehicle_id: review.vehicleId });
      saveAccess(result.reference, result.accessToken, result.accessExpiresAt);
      try {
        sessionStorage.setItem("cab.last.v1", JSON.stringify(result));
      } catch {
        /* ignore */
      }
      draftStore.reset();
      setReview(null);
      navigate("/booking-success", { state: { result } });
    } catch (err) {
      const e = err instanceof ApiError ? err : new ApiError("Something went wrong. Please try again.", "unknown");
      setReview(null); // values stay in the form so the customer can fix and retry
      if (e.kind === "city") {
        setError("pickupCityId", { message: e.message });
      } else if (e.kind === "validation" && e.issues.length) {
        let mapped = false;
        for (const i of e.issues) {
          if (i.path && i.path in draftStore.get().values) {
            setError(i.path as keyof FormInput, { message: i.message });
            mapped = true;
          }
        }
        if (!mapped) setBanner({ kind: e.kind, message: e.message });
      } else {
        setBanner({ kind: e.kind, message: e.message, reference: e.reference });
      }
    } finally {
      setSubmitting(false);
    }
  }

  const onDark = variant === "hero";
  const e = errors;
  return (
    <form
      id={id}
      noValidate
      onSubmit={handleSubmit(onValid)}
      aria-labelledby={`${id}-title`}
      className={cx("relative rounded-3xl border bg-white p-5 text-ink sm:p-7", onDark ? "border-white/20 shadow-form" : "border-line shadow-card")}
    >
      <div className="mb-5">
        <h2 id={`${id}-title`} className="text-xl font-extrabold sm:text-2xl">
          Book Your Ride
        </h2>
        <p className="mt-1 text-sm text-muted">Tell us about your journey — our team will confirm availability and pricing.</p>
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2">
        <Field label="Full Name" required error={e.fullName?.message}>
          {({ id: fid, describedBy, invalid }) => (
            <input id={fid} type="text" autoComplete="name" placeholder="Enter your full name" aria-invalid={invalid || undefined} aria-describedby={describedBy} className="input" {...register("fullName")} />
          )}
        </Field>

        <Field label="Mobile Number" required error={e.mobile?.message}>
          {({ id: fid, describedBy, invalid }) => (
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1.5 border-r border-line pl-3.5 pr-3 text-[15px] font-semibold text-navy" aria-hidden="true">
                +91
              </span>
              <input
                id={fid}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="Enter your mobile number"
                maxLength={16}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                aria-label="Mobile number, India country code +91"
                className="input pl-[4.25rem]"
                {...register("mobile")}
              />
            </div>
          )}
        </Field>

        <Field label="Pickup Location" required error={e.pickupCityId?.message}>
          {({ id: fid, describedBy, invalid }) => (
            <Controller
              control={control}
              name="pickupCityId"
              render={({ field }) => (
                <Combobox
                  id={fid}
                  options={CITY_OPTIONS}
                  value={field.value}
                  onChange={(v) => {
                    field.onChange(v);
                    track("pickup_city_selected", { pickup_city_id: v });
                  }}
                  onBlur={field.onBlur}
                  placeholder="Select your pickup city"
                  invalid={invalid}
                  describedBy={describedBy}
                />
              )}
            />
          )}
        </Field>

        <Field label="Drop Location" required error={e.dropLocation?.message} hint="City, address, airport, railway station, hotel or landmark">
          {({ id: fid, describedBy, invalid }) => (
            <input id={fid} type="text" autoComplete="off" placeholder="Enter your destination" maxLength={200} aria-invalid={invalid || undefined} aria-describedby={describedBy} className="input" {...register("dropLocation")} />
          )}
        </Field>

        <Field label="Pickup Date" required error={e.pickupDate?.message}>
          {({ id: fid, describedBy, invalid }) => (
            <Controller control={control} name="pickupDate" render={({ field }) => <DatePicker id={fid} value={field.value} onChange={field.onChange} onBlur={field.onBlur} invalid={invalid} describedBy={describedBy} />} />
          )}
        </Field>

        <Field label="Pickup Time" required error={e.pickupTime?.message}>
          {({ id: fid, describedBy, invalid }) => (
            <Controller control={control} name="pickupTime" render={({ field }) => <TimePicker id={fid} value={field.value} onChange={field.onChange} onBlur={field.onBlur} invalid={invalid} describedBy={describedBy} />} />
          )}
        </Field>
      </div>

      <div className="mt-5">
        <div id={`${id}-veh-label`} className="label">
          Choose Your Vehicle <span aria-hidden="true" className="text-red-700">*</span>
        </div>
        <Controller
          control={control}
          name="vehicleId"
          render={({ field }) => (
            <VehicleSelector
              value={field.value}
              onChange={(v) => {
                field.onChange(v);
                track("vehicle_category_selected", { vehicle_id: v });
              }}
              onBlur={field.onBlur}
              invalid={!!e.vehicleId}
              describedBy={e.vehicleId ? `${id}-veh-err` : undefined}
              columns={variant === "page" ? 3 : 2}
            />
          )}
        />
        {e.vehicleId && (
          <p id={`${id}-veh-err`} role="alert" className="field-error">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {e.vehicleId.message}
          </p>
        )}
      </div>

      <div className="mt-5">
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-snug text-ink">
          <input type="checkbox" aria-invalid={!!e.acceptedTerms || undefined} aria-describedby={e.acceptedTerms ? `${id}-terms-err` : undefined} className="mt-0.5 size-5 shrink-0 rounded border-line-strong accent-blue" {...register("acceptedTerms")} />
          <span>
            I have read and agree to the{" "}
            <Link to="/privacy-policy" target="_blank" className="font-semibold text-blue underline underline-offset-2">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link to="/terms-and-conditions" target="_blank" className="font-semibold text-blue underline underline-offset-2">
              Booking Terms
            </Link>
            , and understand this is a booking <em>request</em>, not a confirmed reservation.
          </span>
        </label>
        {e.acceptedTerms && (
          <p id={`${id}-terms-err`} role="alert" className="field-error">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {e.acceptedTerms.message}
          </p>
        )}
      </div>

      {/* Honeypot: invisible to people, tempting to bots */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-0 h-0 w-0 overflow-hidden">
        <label>
          Website
          <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {banner && (
        <div role="alert" className={cx("mt-5 flex items-start gap-3 rounded-xl border p-3.5 text-sm", banner.kind === "network" ? "border-amber-300 bg-amber-50 text-amber-900" : "border-red-200 bg-red-50 text-red-900")}>
          {banner.kind === "network" ? <WifiOff aria-hidden="true" className="mt-0.5 size-5 shrink-0" /> : <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />}
          <div>
            <p className="font-semibold">{banner.message}</p>
            {banner.reference && <p className="mt-1">Existing request reference: <strong>{banner.reference}</strong></p>}
          </div>
        </div>
      )}

      <button type="submit" className="btn btn-primary btn-lg mt-6 w-full" disabled={submitting}>
        Request My Booking <ArrowRight aria-hidden="true" className="size-5" />
      </button>
      <p className="mt-3 flex items-center justify-center gap-2 text-center text-[13px] text-muted">
        <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-blue" />
        No online payment required to submit your booking request.
      </p>

      {wa && (
        <div className="mt-4 border-t border-line pt-4 text-center">
          <button
            type="button"
            className="btn btn-outline min-h-11 w-full text-[13px]"
            onClick={() => {
              track("whatsapp_cta_clicked", { source: "booking_form" });
              window.open(wa(getValues()), "_blank", "noopener,noreferrer");
            }}
          >
            <MessageCircle aria-hidden="true" className="size-4 text-green-700" /> Prefer WhatsApp? Send these details to us
          </button>
          <p className="mt-1.5 text-xs text-muted">Opens WhatsApp with your message pre-filled. Nothing is sent until you press send.</p>
        </div>
      )}

      <Modal
        open={!!review}
        onClose={() => !submitting && setReview(null)}
        title="Review your booking request"
        description="Please check your details. You can go back and edit anything before submitting."
        footer={
          <>
            <button type="button" className="btn btn-outline" disabled={submitting} onClick={() => setReview(null)}>
              Edit Details
            </button>
            <button type="button" className="btn btn-primary" disabled={submitting} onClick={confirm}>
              {submitting ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Submitting…
                </>
              ) : (
                "Confirm & Submit Request"
              )}
            </button>
          </>
        }
      >
        {review && <ReviewSummary data={review} />}
      </Modal>
    </form>
  );
}

function ReviewSummary({ data }: { data: BookingFormData }) {
  const rows: [string, string][] = [
    ["Full Name", data.fullName],
    ["Mobile Number", data.mobile.replace(/^\+91/, "+91 ")],
    ["Pickup City", getPickupCity(data.pickupCityId)?.name ?? ""],
    ["Drop Location", data.dropLocation],
    ["Pickup Date", formatDateStringIN(data.pickupDate)],
    ["Pickup Time", formatTimeString12h(data.pickupTime) + " IST"],
    ["Vehicle", getVehicleCategory(data.vehicleId)?.name ?? ""],
  ];
  return (
    <>
      <dl className="divide-y divide-line rounded-xl border border-line">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-3 px-4 py-3 text-sm sm:grid-cols-[9rem_1fr]">
            <dt className="text-muted">{k}</dt>
            <dd className="break-words font-semibold text-navy">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 rounded-xl bg-gold-tint px-4 py-3 text-sm text-navy">
        This is a <strong>booking request</strong>. It is not a confirmed reservation until our team reviews availability, shares a quotation and confirms with you.
      </p>
    </>
  );
}
