import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Ban, CheckCheck, CheckCircle2, ClipboardList, Eye, FileText, Loader2, MessageCircle, Pencil, Phone, Printer, Save, StickyNote, ThumbsDown, X } from "lucide-react";
import {
  BookingStatus,
  canTransition,
  formatDateStringIN,
  PICKUP_CITIES,
  STATUS_LABELS,
  utcToIstParts,
  VEHICLE_CATEGORIES,
  fullNameSchema,
  mobileSchema,
  dropLocationSchema,
  quotationAmountSchema,
} from "@shared";
import { Combobox } from "@/components/ui/Combobox";
import { TimePicker } from "@/components/ui/TimePicker";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { api, ApiError } from "@/lib/api";
import { fmtDateTimeIst, inr } from "@/lib/format";
import { whatsappUrl } from "@/lib/whatsapp";
import { BookingRecord, fs, toBooking } from "../data";
import { useAdminAuth } from "../auth";
import { Drawer } from "./Drawer";

const CITY_OPTIONS = PICKUP_CITIES.map((c) => ({ value: c.id, label: c.name }));

interface AuditRow {
  id: string;
  action: string;
  actorEmail: string;
  createdAt: Date;
  details: Record<string, unknown>;
}

const ACTION_LABELS: Record<string, string> = {
  "booking.create_manual": "Created manually",
  "booking.update": "Details edited",
  "booking.note": "Note added",
  "booking.quotation": "Quotation updated",
  "booking.status.under_review": "Moved to Under Review",
  "booking.status.confirmed": "Confirmed",
  "booking.status.rejected": "Rejected",
  "booking.status.cancelled": "Cancelled",
  "booking.status.completed": "Marked completed",
};

export function BookingDrawer({ bookingId, onClose }: { bookingId: string | null; onClose: () => void }) {
  const { can } = useAdminAuth();
  const canManage = can("manageBookings");
  const [b, setB] = useState<BookingRecord | null>(null);
  const [missing, setMissing] = useState(false);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [reasonFor, setReasonFor] = useState<"rejected" | "cancelled" | null>(null);

  // Live subscription to the booking
  useEffect(() => {
    if (!bookingId) {
      setB(null);
      return;
    }
    setMissing(false);
    setMsg(null);
    setEditing(false);
    let unsub: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      const { db, doc, onSnapshot } = await fs();
      if (cancelled) return;
      unsub = onSnapshot(
        doc(db, "bookings", bookingId),
        (snap) => (snap.exists() ? setB(toBooking(snap.id, snap.data())) : setMissing(true)),
        () => setMissing(true),
      );
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [bookingId]);

  // Audit trail (owner/admin only — rules deny viewers)
  useEffect(() => {
    setAudit([]);
    if (!bookingId || !can("readAudit")) return;
    let live = true;
    (async () => {
      try {
        const { db, collection, query, where, orderBy, limit, getDocs } = await fs();
        const snap = await getDocs(query(collection(db, "audit_logs"), where("bookingId", "==", bookingId), orderBy("createdAt", "desc"), limit(50)));
        if (live)
          setAudit(
            snap.docs.map((d) => {
              const x = d.data();
              return { id: d.id, action: x.action, actorEmail: x.actorEmail, createdAt: x.createdAt?.toDate?.() ?? new Date(0), details: x.details ?? {} };
            }),
          );
      } catch {
        /* viewer / offline */
      }
    })();
    return () => {
      live = false;
    };
  }, [bookingId, b?.updatedAt, can]);

  async function run(key: string, fn: () => Promise<unknown>, okText: string) {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
      setMsg({ type: "ok", text: okText });
      return true;
    } catch (e) {
      setMsg({ type: "err", text: e instanceof ApiError ? e.message : "Something went wrong." });
      return false;
    } finally {
      setBusy(null);
    }
  }

  const allowed = (to: BookingStatus) => !!b && canTransition(b.status, to);

  return (
    <Drawer
      open={!!bookingId}
      onClose={onClose}
      title={b?.reference ?? (missing ? "Booking not found" : "Loading…")}
      subtitle={b && <StatusBadge status={b.status} />}
    >
      {missing && <p className="p-6 text-sm text-red-800">This booking could not be loaded. It may have been removed, or you may not have access.</p>}
      {!b && !missing && (
        <div className="space-y-3 p-6">
          <div className="skeleton h-6 w-1/2" />
          <div className="skeleton h-40 w-full" />
        </div>
      )}
      {b && (
        <div className="space-y-5 p-5">
          {msg && (
            <p role={msg.type === "err" ? "alert" : "status"} className={`flex items-start gap-2 rounded-xl border p-3 text-sm font-semibold ${msg.type === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>
              {msg.type === "ok" ? <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />}
              {msg.text}
            </p>
          )}

          {/* Actions */}
          {canManage && (
            <section aria-label="Actions" className="no-print rounded-2xl border border-line bg-white p-4">
              <h3 className="text-sm font-extrabold text-navy">Actions</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {allowed("under_review") && (
                  <button className="btn btn-outline min-h-10" disabled={!!busy} onClick={() => run("review", () => api.adminChangeStatus(b.id, "under_review"), "Moved to Under Review.")}>
                    <Eye aria-hidden="true" className="size-4" /> Start review
                  </button>
                )}
                {allowed("confirmed") && (
                  <button className="btn btn-blue min-h-10" disabled={!!busy || b.quotationAmount === null} title={b.quotationAmount === null ? "Provide a quotation first" : undefined} onClick={() => run("confirm", () => api.adminChangeStatus(b.id, "confirmed"), "Booking confirmed.")}>
                    <CheckCircle2 aria-hidden="true" className="size-4" /> Confirm booking
                  </button>
                )}
                {allowed("completed") && (
                  <button className="btn btn-dark min-h-10" disabled={!!busy} onClick={() => run("complete", () => api.adminChangeStatus(b.id, "completed"), "Marked as completed.")}>
                    <CheckCheck aria-hidden="true" className="size-4" /> Mark completed
                  </button>
                )}
                {allowed("rejected") && (
                  <button className="btn btn-outline min-h-10 text-red-800" disabled={!!busy} onClick={() => setReasonFor("rejected")}>
                    <ThumbsDown aria-hidden="true" className="size-4" /> Reject…
                  </button>
                )}
                {allowed("cancelled") && (
                  <button className="btn btn-outline min-h-10 text-red-800" disabled={!!busy} onClick={() => setReasonFor("cancelled")}>
                    <Ban aria-hidden="true" className="size-4" /> Cancel…
                  </button>
                )}
                {!allowed("under_review") && !allowed("confirmed") && !allowed("completed") && !allowed("rejected") && !allowed("cancelled") && <p className="text-sm text-muted">This booking is closed — no further status changes are possible.</p>}
              </div>
              {b.quotationAmount === null && (b.status === "pending" || b.status === "under_review") && <p className="mt-2 text-xs text-muted">Provide a quotation below to enable confirmation.</p>}
            </section>
          )}

          {/* Details */}
          <section aria-label="Booking details" className="rounded-2xl border border-line bg-white p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-navy">Customer &amp; journey</h3>
              {canManage && !editing && !["completed", "cancelled", "rejected"].includes(b.status) && (
                <button className="btn btn-ghost no-print min-h-9 px-3 text-sm" onClick={() => setEditing(true)}>
                  <Pencil aria-hidden="true" className="size-4" /> Edit
                </button>
              )}
            </div>
            {editing ? (
              <EditForm
                b={b}
                busy={busy === "edit"}
                onCancel={() => setEditing(false)}
                onSave={async (changes) => {
                  if (Object.keys(changes).length === 0) return setEditing(false);
                  if (await run("edit", () => api.adminUpdateBooking(b.id, changes), "Details updated.")) setEditing(false);
                }}
              />
            ) : (
              <dl className="mt-3 divide-y divide-line text-sm">
                {(
                  [
                    ["Customer", b.fullName],
                    ["Mobile", b.mobile],
                    ["Pickup city", b.pickupCityName],
                    ["Drop location", b.dropLocation],
                    ["Pickup (IST)", fmtDateTimeIst(b.pickupAt)],
                    ["Vehicle", b.vehicleName],
                    ["Source", b.source.replace("_", " ")],
                    ["Created", fmtDateTimeIst(b.createdAt)],
                    ["Terms acknowledged", b.termsAcknowledged ? `Yes (${b.termsVersion ?? "n/a"})` : "No (manual booking)"],
                  ] as [string, string][]
                ).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3 py-2">
                    <dt className="text-muted">{k}</dt>
                    <dd className="break-words font-semibold text-navy">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="no-print mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
              <a className="btn btn-outline min-h-10" href={`tel:${b.mobile}`}>
                <Phone aria-hidden="true" className="size-4" /> Call
              </a>
              <a className="btn btn-outline min-h-10" target="_blank" rel="noopener noreferrer" href={whatsappUrl(b.mobile, `Hello ${b.fullName}, this is regarding your booking request ${b.reference}.`)}>
                <MessageCircle aria-hidden="true" className="size-4 text-green-700" /> WhatsApp customer
              </a>
              <button
                className="btn btn-outline min-h-10"
                onClick={() => {
                  document.body.classList.add("print-booking");
                  window.print();
                  window.setTimeout(() => document.body.classList.remove("print-booking"), 500);
                }}
              >
                <Printer aria-hidden="true" className="size-4" /> Print
              </button>
            </div>
          </section>

          {/* Quotation */}
          <QuotationCard b={b} canManage={canManage} busy={busy === "quote"} onSave={(amount, note) => run("quote", () => api.adminSetQuotation(b.id, amount, note || undefined), "Quotation saved. The customer can now see it when tracking.")} />

          {/* Notes */}
          <NotesCard b={b} canManage={canManage} busy={busy === "note"} onAdd={(text) => run("note", () => api.adminAddNote(b.id, text), "Note added.")} />

          {/* History */}
          <section aria-label="History" className="rounded-2xl border border-line bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-navy">
              <ClipboardList aria-hidden="true" className="size-4" /> Status history
            </h3>
            <ol className="mt-3 space-y-3">
              {[...b.statusHistory].reverse().map((h, i) => (
                <li key={i} className="text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={h.status} short />
                    <span className="text-xs text-muted">{fmtDateTimeIst(h.at)}</span>
                    <span className="text-xs text-muted">· {h.by}</span>
                  </div>
                  {h.note && <p className="mt-1 text-ink">{h.note}</p>}
                </li>
              ))}
            </ol>
            {audit.length > 0 && (
              <>
                <h3 className="mt-5 flex items-center gap-2 text-sm font-extrabold text-navy">
                  <FileText aria-hidden="true" className="size-4" /> Audit trail
                </h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {audit.map((a) => (
                    <li key={a.id} className="rounded-lg bg-surface px-3 py-2">
                      <span className="font-semibold text-navy">{ACTION_LABELS[a.action] ?? a.action}</span>
                      <span className="text-xs text-muted">
                        {" "}
                        · {a.actorEmail} · {fmtDateTimeIst(a.createdAt)}
                      </span>
                      {a.action === "booking.update" && <AuditDiff details={a.details} />}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      )}

      <ReasonDialog
        kind={reasonFor}
        busy={busy === "reason"}
        onClose={() => setReasonFor(null)}
        onSubmit={async (reason) => {
          if (!b || !reasonFor) return;
          if (await run("reason", () => api.adminChangeStatus(b.id, reasonFor, reason), reasonFor === "rejected" ? "Booking rejected." : "Booking cancelled.")) setReasonFor(null);
        }}
      />
    </Drawer>
  );
}

function AuditDiff({ details }: { details: Record<string, unknown> }) {
  const before = (details.before ?? {}) as Record<string, unknown>;
  const after = (details.after ?? {}) as Record<string, unknown>;
  return (
    <ul className="mt-1 space-y-0.5 text-xs text-muted">
      {Object.keys(after).map((k) => (
        <li key={k}>
          <span className="font-semibold">{k}</span>: {String(before[k] ?? "—")} → {String(after[k] ?? "—")}
        </li>
      ))}
    </ul>
  );
}

function QuotationCard({ b, canManage, busy, onSave }: { b: BookingRecord; canManage: boolean; busy: boolean; onSave: (amount: number, note: string) => Promise<boolean> }) {
  const [amount, setAmount] = useState(b.quotationAmount?.toString() ?? "");
  const [note, setNote] = useState(b.customerNote ?? "");
  const [err, setErr] = useState<string | undefined>();
  useEffect(() => {
    setAmount(b.quotationAmount?.toString() ?? "");
    setNote(b.customerNote ?? "");
  }, [b.quotationAmount, b.customerNote, b.id]);
  // The server only accepts quotations while the request is still open (pending / under review / quoted)
  const locked = !["pending", "under_review", "quotation_provided"].includes(b.status);
  return (
    <section aria-label="Quotation" className="rounded-2xl border border-line bg-white p-4">
      <h3 className="text-sm font-extrabold text-navy">Quotation</h3>
      {b.quotationAmount !== null && (
        <p className="mt-2 text-2xl font-extrabold text-navy">
          {inr(b.quotationAmount)} <span className="text-xs font-semibold text-muted">visible to customer on tracking</span>
        </p>
      )}
      {canManage && !locked && (
        <form
          className="no-print mt-3 grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const parsed = quotationAmountSchema.safeParse(Number(amount));
            if (!parsed.success) return setErr(parsed.error.issues[0]?.message);
            setErr(undefined);
            await onSave(parsed.data, note);
          }}
        >
          <Field label="Amount (INR)" error={err} required>
            {({ id, describedBy, invalid }) => <input id={id} className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder="e.g. 18500" aria-invalid={invalid || undefined} aria-describedby={describedBy} />}
          </Field>
          <Field label="Note for the customer (optional)" hint="Shown to the customer on the tracking page — e.g. what the quotation includes.">
            {({ id, describedBy }) => <textarea id={id} rows={2} maxLength={500} className="input min-h-20 py-2.5" value={note} onChange={(e) => setNote(e.target.value)} aria-describedby={describedBy} />}
          </Field>
          <button className="btn btn-dark" disabled={busy}>
            {busy ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />} {b.quotationAmount === null ? "Provide quotation" : "Update quotation"}
          </button>
        </form>
      )}
      {locked && b.quotationAmount === null && <p className="mt-2 text-sm text-muted">No quotation was provided.</p>}
    </section>
  );
}

function NotesCard({ b, canManage, busy, onAdd }: { b: BookingRecord; canManage: boolean; busy: boolean; onAdd: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  return (
    <section aria-label="Internal notes" className="rounded-2xl border border-line bg-white p-4">
      <h3 className="flex items-center gap-2 text-sm font-extrabold text-navy">
        <StickyNote aria-hidden="true" className="size-4" /> Internal notes <span className="text-xs font-semibold text-muted">(never shown to customers)</span>
      </h3>
      <ul className="mt-3 space-y-2">
        {b.internalNotes.length === 0 && <li className="text-sm text-muted">No notes yet.</li>}
        {[...b.internalNotes].reverse().map((n, i) => (
          <li key={i} className="rounded-lg bg-surface px-3 py-2 text-sm">
            <p className="whitespace-pre-wrap">{n.text}</p>
            <p className="mt-1 text-xs text-muted">
              {n.by} · {fmtDateTimeIst(n.at)}
            </p>
          </li>
        ))}
      </ul>
      {canManage && (
        <form
          className="no-print mt-3 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim()) return;
            if (await onAdd(text.trim())) setText("");
          }}
        >
          <label className="sr-only" htmlFor="note-input">
            Add an internal note
          </label>
          <input id="note-input" className="input min-h-11" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Add an internal note" />
          <button className="btn btn-outline" disabled={busy || !text.trim()}>
            Add
          </button>
        </form>
      )}
    </section>
  );
}

function ReasonDialog({ kind, busy, onClose, onSubmit }: { kind: "rejected" | "cancelled" | null; busy: boolean; onClose: () => void; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | undefined>();
  useEffect(() => {
    setReason("");
    setErr(undefined);
  }, [kind]);
  const verb = kind === "rejected" ? "Reject" : "Cancel";
  return (
    <Modal
      open={!!kind}
      onClose={onClose}
      title={`${verb} this booking`}
      description="The reason is saved in the booking history and shown to the customer on the tracking page."
      footer={
        <>
          <button className="btn btn-outline" onClick={onClose} disabled={busy}>
            Keep booking
          </button>
          <button
            className="btn btn-dark"
            disabled={busy}
            onClick={() => {
              if (reason.trim().length < 3) return setErr("Please provide a reason (at least 3 characters).");
              onSubmit(reason.trim());
            }}
          >
            {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />} {verb} booking
          </button>
        </>
      }
    >
      <Field label="Reason" required error={err}>
        {({ id, describedBy, invalid }) => <textarea id={id} rows={3} maxLength={500} className="input min-h-24 py-2.5" value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} />}
      </Field>
    </Modal>
  );
}

function EditForm({ b, busy, onSave, onCancel }: { b: BookingRecord; busy: boolean; onSave: (changes: Record<string, string>) => void; onCancel: () => void }) {
  const initial = useMemo(() => {
    const p = utcToIstParts(b.pickupAt);
    return { fullName: b.fullName, mobile: b.mobile, pickupCityId: b.pickupCityId, dropLocation: b.dropLocation, pickupDate: p.date, pickupTime: p.time, vehicleId: b.vehicleId };
  }, [b]);
  const [v, setV] = useState(initial);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof typeof v) => (val: string) => setV((s) => ({ ...s, [k]: val }));

  function submit() {
    const e: Record<string, string> = {};
    const name = fullNameSchema.safeParse(v.fullName);
    const mob = mobileSchema.safeParse(v.mobile);
    const drop = dropLocationSchema.safeParse(v.dropLocation);
    if (!name.success) e.fullName = name.error.issues[0]!.message;
    if (!mob.success) e.mobile = mob.error.issues[0]!.message;
    if (!drop.success) e.dropLocation = drop.error.issues[0]!.message;
    if (!v.pickupDate) e.pickupDate = "Select a date.";
    if (!v.pickupTime) e.pickupTime = "Select a time.";
    setErrs(e);
    if (Object.keys(e).length) return;
    const changes: Record<string, string> = {};
    if (name.success && name.data !== initial.fullName) changes.fullName = name.data;
    if (mob.success && mob.data !== initial.mobile) changes.mobile = mob.data;
    if (drop.success && drop.data !== initial.dropLocation) changes.dropLocation = drop.data;
    if (v.pickupCityId !== initial.pickupCityId) changes.pickupCityId = v.pickupCityId;
    if (v.vehicleId !== initial.vehicleId) changes.vehicleId = v.vehicleId;
    if (v.pickupDate !== initial.pickupDate) changes.pickupDate = v.pickupDate;
    if (v.pickupTime !== initial.pickupTime) changes.pickupTime = v.pickupTime;
    onSave(changes);
  }

  return (
    <div className="mt-3 grid gap-3">
      <Field label="Customer name" error={errs.fullName}>
        {({ id, describedBy, invalid }) => <input id={id} className="input" value={v.fullName} onChange={(e) => set("fullName")(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} />}
      </Field>
      <Field label="Mobile" error={errs.mobile}>
        {({ id, describedBy, invalid }) => <input id={id} className="input" inputMode="tel" value={v.mobile} onChange={(e) => set("mobile")(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} />}
      </Field>
      <Field label="Pickup city (approved cities only)">
        {({ id }) => <Combobox id={id} options={CITY_OPTIONS} value={v.pickupCityId} onChange={set("pickupCityId")} placeholder="Select pickup city" />}
      </Field>
      <Field label="Drop location" error={errs.dropLocation}>
        {({ id, describedBy, invalid }) => <input id={id} className="input" value={v.dropLocation} onChange={(e) => set("dropLocation")(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} />}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={`Pickup date (${v.pickupDate ? formatDateStringIN(v.pickupDate) : "—"})`} error={errs.pickupDate}>
          {({ id, describedBy, invalid }) => <input id={id} type="date" className="input" value={v.pickupDate} onChange={(e) => set("pickupDate")(e.target.value)} aria-invalid={invalid || undefined} aria-describedby={describedBy} />}
        </Field>
        <Field label="Pickup time" error={errs.pickupTime}>
          {({ id, describedBy, invalid }) => <TimePicker id={id} value={v.pickupTime} onChange={set("pickupTime")} invalid={invalid} describedBy={describedBy} />}
        </Field>
      </div>
      <Field label="Vehicle">
        {({ id }) => (
          <select id={id} className="input" value={v.vehicleId} onChange={(e) => set("vehicleId")(e.target.value)}>
            {VEHICLE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <p className="text-xs text-muted">Status after edit stays “{STATUS_LABELS[b.status]}”. Changing a pickup time to the past is not allowed.</p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-dark" onClick={submit} disabled={busy}>
          {busy ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />} Save changes
        </button>
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
          <X aria-hidden="true" className="size-4" /> Cancel
        </button>
      </div>
    </div>
  );
}
