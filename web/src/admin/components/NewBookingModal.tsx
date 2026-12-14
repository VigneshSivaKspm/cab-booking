import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createAdminBookingSchema, PICKUP_CITIES, VEHICLE_CATEGORIES } from "@shared";
import { Combobox } from "@/components/ui/Combobox";
import { DatePicker } from "@/components/ui/DatePicker";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { TimePicker } from "@/components/ui/TimePicker";
import { api, ApiError } from "@/lib/api";

const CITY_OPTIONS = PICKUP_CITIES.map((c) => ({ value: c.id, label: c.name }));
const EMPTY = { fullName: "", mobile: "", pickupCityId: "", dropLocation: "", pickupDate: "", pickupTime: "", vehicleId: "", source: "phone", internalNote: "" };

/** Manual booking (phone / WhatsApp / walk-in). Uses the SAME approved-city whitelist as the public form. */
export function NewBookingModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string, reference: string) => void }) {
  const [v, setV] = useState(EMPTY);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof EMPTY) => (val: string) => setV((s) => ({ ...s, [k]: val }));

  async function submit() {
    setBanner(null);
    const payload = { ...v, internalNote: v.internalNote.trim() || undefined };
    const parsed = createAdminBookingSchema().safeParse(payload);
    if (!parsed.success) {
      const e: Record<string, string> = {};
      for (const i of parsed.error.issues) e[String(i.path[0] ?? "form")] ??= i.message;
      setErrs(e);
      return;
    }
    setErrs({});
    setBusy(true);
    try {
      const res = await api.adminCreateBooking(parsed.data as Record<string, unknown>);
      setV(EMPTY);
      onCreated(res.id, res.reference);
    } catch (e) {
      setBanner(e instanceof ApiError ? e.message : "Could not create the booking.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      size="lg"
      title="Create manual booking"
      description="For requests received by phone, WhatsApp or in person. Pickup is limited to the approved cities."
      footer={
        <>
          <button className="btn btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-dark" onClick={submit} disabled={busy}>
            {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />} Create booking
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Customer name" required error={errs.fullName}>
          {({ id, describedBy, invalid }) => <input id={id} className="input" value={v.fullName} onChange={(e) => set("fullName")(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} />}
        </Field>
        <Field label="Mobile number" required error={errs.mobile}>
          {({ id, describedBy, invalid }) => <input id={id} className="input" inputMode="tel" value={v.mobile} onChange={(e) => set("mobile")(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} />}
        </Field>
        <Field label="Pickup location" required error={errs.pickupCityId}>
          {({ id, describedBy, invalid }) => <Combobox id={id} options={CITY_OPTIONS} value={v.pickupCityId} onChange={set("pickupCityId")} placeholder="Select pickup city" invalid={invalid} describedBy={describedBy} />}
        </Field>
        <Field label="Drop location" required error={errs.dropLocation}>
          {({ id, describedBy, invalid }) => <input id={id} className="input" value={v.dropLocation} onChange={(e) => set("dropLocation")(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} />}
        </Field>
        <Field label="Pickup date" required error={errs.pickupDate}>
          {({ id, describedBy, invalid }) => <DatePicker id={id} value={v.pickupDate} onChange={set("pickupDate")} invalid={invalid} describedBy={describedBy} />}
        </Field>
        <Field label="Pickup time" required error={errs.pickupTime}>
          {({ id, describedBy, invalid }) => <TimePicker id={id} value={v.pickupTime} onChange={set("pickupTime")} invalid={invalid} describedBy={describedBy} />}
        </Field>
        <Field label="Vehicle" required error={errs.vehicleId}>
          {({ id, describedBy, invalid }) => (
            <select id={id} className="input" value={v.vehicleId} onChange={(e) => set("vehicleId")(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy}>
              <option value="">Choose vehicle</option>
              {VEHICLE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Booking source" required>
          {({ id }) => (
            <select id={id} className="input" value={v.source} onChange={(e) => set("source")(e.target.value)}>
              <option value="phone">Phone call</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="walk_in">Walk-in</option>
              <option value="other">Other</option>
            </select>
          )}
        </Field>
        <Field label="Internal note (optional)" className="sm:col-span-2" error={errs.internalNote}>
          {({ id }) => <textarea id={id} rows={2} maxLength={1000} className="input min-h-20 py-2.5" value={v.internalNote} onChange={(e) => set("internalNote")(e.target.value)} />}
        </Field>
      </div>
      {banner && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-900">
          {banner}
        </p>
      )}
    </Modal>
  );
}
