import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Controller, Resolver, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, ArrowRight, MessageCircle, ShieldCheck } from "lucide-react";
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
import { track } from "@/lib/analytics";
import { draftStore, useDraft } from "@/lib/draftStore";
import { buildEnquiryMessage, openWhatsApp, WHATSAPP_UNAVAILABLE, whatsappUrl } from "@/lib/whatsapp";
import { WhatsAppHandoff } from "@/components/ui/WhatsAppHandoff";
import { cx } from "@/lib/format";

type FormInput = Omit<BookingFormValues, "acceptedTerms"> & { acceptedTerms: boolean };
const schema = createBookingFormSchema();
const CITY_OPTIONS = PICKUP_CITIES.map((c) => ({ value: c.id, label: c.name }));

interface Props {
  /** "home": wide card under the hero photo; "page": layout on the Book page */
  variant?: "home" | "page";
  id?: string;
}

export function BookingForm({ variant = "home", id = "booking-form" }: Props) {
  const { settings, hasWhatsapp } = useSettings();
  const draft = useDraft();
  const [review, setReview] = useState<BookingFormData | null>(null);
  const [sentUrl, setSentUrl] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const started = useRef(false);

  const {
    control,
    register,
    handleSubmit,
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

  const onValid = (data: BookingFormData) => {
    setUnavailable(!hasWhatsapp);
    setSentUrl(null);
    setBlocked(false);
    if (hasWhatsapp) setReview(data);
  };

  function closeModal() {
    setReview(null);
    setSentUrl(null);
    setBlocked(false);
  }

  // Opened straight from the button click, so the browser does not block the new tab.
  function send() {
    if (!review) return;
    const url = whatsappUrl(settings.contact.whatsapp, buildEnquiryMessage(review));
    track("whatsapp_cta_clicked", { source: "booking_form" });
    setBlocked(!openWhatsApp(url));
    setSentUrl(url);
  }

  const home = variant === "home";
  const e = errors;
  return (
    <form
      id={id}
      noValidate
      onSubmit={handleSubmit(onValid)}
      aria-labelledby={`${id}-title`}
      className={cx("relative rounded-3xl border border-line bg-white p-5 text-ink sm:p-7", home ? "shadow-lift lg:p-9" : "shadow-card")}
    >
      <div className="mb-5">
        <h2 id={`${id}-title`} className="text-xl font-extrabold sm:text-2xl">
          Book Your Ride
        </h2>
        <p className="mt-1 text-sm text-muted">Tell us about your journey — our team will confirm availability and pricing.</p>
      </div>

      <div className={cx("grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2", home && "lg:grid-cols-3")}>
        <Field label="Full Name" required error={e.fullName?.message}>
          {({ id: fid, describedBy, invalid }) => (
            <input id={fid} type="text" autoComplete="name" placeholder="Enter your full name" aria-required="true" aria-invalid={invalid || undefined} aria-describedby={describedBy} className="input" {...register("fullName")} />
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
                maxLength={25}
                aria-required="true"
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
            <input id={fid} type="text" autoComplete="off" placeholder="Enter your destination" maxLength={200} aria-required="true" aria-invalid={invalid || undefined} aria-describedby={describedBy} className="input" {...register("dropLocation")} />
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
              columns={3}
              compact={home}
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
          <input type="checkbox" aria-required="true" aria-invalid={!!e.acceptedTerms || undefined} aria-describedby={e.acceptedTerms ? `${id}-terms-err` : undefined} className="mt-0.5 size-5 shrink-0 rounded border-line-strong accent-blue" {...register("acceptedTerms")} />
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

      {unavailable && (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm font-semibold text-amber-900">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          {WHATSAPP_UNAVAILABLE}
        </div>
      )}

      <button type="submit" className={cx("btn btn-primary btn-lg mt-6 w-full", home && "mx-auto flex max-w-md")}>
        Request My Booking <ArrowRight aria-hidden="true" className="size-5" />
      </button>
      <p className="mt-3 flex items-center justify-center gap-2 text-center text-[13px] text-muted">
        <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-blue" />
        No online payment required to submit your booking request.
      </p>
      <p className="mt-1 text-center text-xs text-muted">Your request is sent to us on WhatsApp.</p>

      <Modal
        open={!!review}
        onClose={closeModal}
        title={sentUrl ? "Almost done" : "Review your booking request"}
        description={sentUrl ? undefined : "Please check your details. You can go back and edit anything before sending."}
        footer={
          sentUrl ? undefined : (
            <>
              <button type="button" className="btn btn-outline" onClick={closeModal}>
                Edit Details
              </button>
              <button type="button" className="btn btn-primary" onClick={send}>
                <MessageCircle aria-hidden="true" className="size-4" /> Send on WhatsApp
              </button>
            </>
          )
        }
      >
        {sentUrl ? (
          <WhatsAppHandoff url={sentUrl} blocked={blocked}>
            <button type="button" className="btn btn-dark" onClick={closeModal}>
              Done
            </button>
          </WhatsAppHandoff>
        ) : (
          review && <ReviewSummary data={review} />
        )}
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
