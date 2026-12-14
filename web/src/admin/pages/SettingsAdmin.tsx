import { ReactNode, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ImagePlus, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { normalizeIndianMobile, notificationPrefsSchema, publicSettingsSchema, PublicSettings } from "@shared";
import { z } from "zod";
import { DEFAULT_SETTINGS, mergeSettings } from "@/config/business";
import { Field } from "@/components/ui/Field";
import { api, ApiError } from "@/lib/api";
import { getStorageInstance } from "@/lib/firebase";
import { fs } from "../data";
import { useAdminAuth } from "../auth";

type Notif = z.infer<typeof notificationPrefsSchema>;

const DEFAULT_NOTIF: Notif = {
  adminEmails: [],
  adminMobiles: [],
  emailFrom: "",
  channels: { adminEmail: true, adminSms: false, adminWhatsapp: false, customerSms: false, customerWhatsapp: false },
  whatsappPhoneNumberId: "",
  whatsappLanguage: "en",
  smsTemplates: {},
  whatsappTemplates: {},
  remindersEnabled: false,
};

const TEMPLATE_TYPES: [string, string][] = [
  ["admin_new_booking", "Admin: new booking"],
  ["booking_received", "Customer: request received"],
  ["quotation_provided", "Customer: quotation provided"],
  ["booking_confirmed", "Customer: booking confirmed"],
  ["booking_cancelled", "Customer: booking cancelled"],
  ["booking_rejected", "Customer: request rejected"],
  ["pickup_reminder", "Customer: pickup reminder"],
];

const LEGAL: { key: keyof PublicSettings["legal"]; label: string }[] = [
  { key: "privacy", label: "Privacy Policy" },
  { key: "terms", label: "Terms & Conditions" },
  { key: "cancellation", label: "Cancellation Policy" },
  { key: "quotation", label: "Booking & Quotation Policy" },
];

function Section({ id, title, children, hint }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="card p-5 sm:p-6">
      <h2 id={`${id}-h`} className="text-lg font-extrabold">
        {title}
      </h2>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export default function SettingsAdmin() {
  const { can } = useAdminAuth();
  const [pub, setPub] = useState<PublicSettings>(DEFAULT_SETTINGS);
  const [notif, setNotif] = useState<Notif>(DEFAULT_NOTIF);
  const [emails, setEmails] = useState("");
  const [mobiles, setMobiles] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState<"pub" | "notif" | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; list?: string[] } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [newClaim, setNewClaim] = useState("");
  const readOnly = !can("manageSettings");

  useEffect(() => {
    (async () => {
      const { db, doc, getDoc } = await fs();
      const [p, n] = await Promise.all([getDoc(doc(db, "business_settings", "public")), getDoc(doc(db, "business_settings", "private"))]);
      if (p.exists()) setPub(mergeSettings(DEFAULT_SETTINGS, p.data() as Partial<PublicSettings>));
      const stored = (n.exists() ? n.data().notifications : null) as Partial<Notif> | null;
      const merged = { ...DEFAULT_NOTIF, ...(stored ?? {}), channels: { ...DEFAULT_NOTIF.channels, ...(stored?.channels ?? {}) } };
      setNotif(merged);
      setEmails(merged.adminEmails.join("\n"));
      setMobiles(merged.adminMobiles.join("\n"));
      setLoaded(true);
    })().catch(() => setLoadFailed(true));
  }, []);

  const setP = <K extends keyof PublicSettings>(k: K, v: PublicSettings[K]) => setPub((s) => ({ ...s, [k]: v }));
  const setIn = <K extends "colors" | "contact" | "social" | "seo" | "homepage" | "analytics">(k: K, field: keyof PublicSettings[K], v: string) => setPub((s) => ({ ...s, [k]: { ...s[k], [field]: v } }));

  async function uploadLogo(file: File) {
    setMsg(null);
    if (!/^image\/(jpeg|png|webp|svg\+xml)$/.test(file.type) || file.size > 2 * 1024 * 1024) return setMsg({ ok: false, text: "Choose a JPG, PNG, WebP or SVG logo under 2 MB." });
    setUploading(true);
    try {
      const [storage, st] = await Promise.all([getStorageInstance(), import("firebase/storage")]);
      const r = st.ref(storage, `brand/logo-${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_").slice(-40)}`);
      await st.uploadBytes(r, file, { contentType: file.type });
      setP("logoUrl", await st.getDownloadURL(r));
      setMsg({ ok: true, text: "Logo uploaded. Save to publish." });
    } catch {
      setMsg({ ok: false, text: "Logo upload failed." });
    } finally {
      setUploading(false);
    }
  }

  async function savePublic() {
    setMsg(null);
    const parsed = publicSettingsSchema.safeParse(pub);
    if (!parsed.success) return setMsg({ ok: false, text: "Please fix the following:", list: parsed.error.issues.map((i) => `${i.path.join(" › ")}: ${i.message}`) });
    setBusy("pub");
    try {
      await api.adminUpdateSettings({ public: parsed.data });
      setMsg({ ok: true, text: "Business settings saved. Changes appear on the public site within moments." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? e.message : "Could not save settings." });
    } finally {
      setBusy(null);
    }
  }

  async function saveNotif() {
    setMsg(null);
    const mobileList = mobiles.split("\n").map((s) => s.trim()).filter(Boolean).map((m) => normalizeIndianMobile(m) ?? m);
    const draft = { ...notif, adminEmails: emails.split("\n").map((s) => s.trim()).filter(Boolean), adminMobiles: mobileList };
    const parsed = notificationPrefsSchema.safeParse(draft);
    if (!parsed.success) return setMsg({ ok: false, text: "Please fix the following:", list: parsed.error.issues.map((i) => `${i.path.join(" › ")}: ${i.message}`) });
    setBusy("notif");
    try {
      await api.adminUpdateSettings({ notifications: parsed.data });
      setMsg({ ok: true, text: "Notification preferences saved." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? e.message : "Could not save." });
    } finally {
      setBusy(null);
    }
  }

  if (readOnly)
    return (
      <div>
        <h1 className="text-2xl font-extrabold">Business settings</h1>
        <p className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Only the account owner can change business settings.</p>
      </div>
    );

  const statusBox = msg && (
    <div role={msg.ok ? "status" : "alert"} className={`rounded-xl border p-3 text-sm font-semibold ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>
      <p className="flex items-center gap-2">
        {msg.ok ? <CheckCircle2 aria-hidden="true" className="size-4" /> : <AlertTriangle aria-hidden="true" className="size-4" />} {msg.text}
      </p>
      {msg.list && (
        <ul className="mt-2 list-disc pl-6 font-normal">
          {msg.list.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
    </div>
  );

  const input = (label: string, value: string, onChange: (v: string) => void, extra?: { hint?: string; placeholder?: string; className?: string; type?: string }) => (
    <Field key={label} label={label} hint={extra?.hint} className={extra?.className}>
      {({ id, describedBy }) => <input id={id} type={extra?.type ?? "text"} className="input" value={value} placeholder={extra?.placeholder} onChange={(e) => onChange(e.target.value)} aria-describedby={describedBy} />}
    </Field>
  );

  return (
    // Disabled until the stored settings arrive, so typing is never overwritten and defaults are never saved over them.
    <fieldset disabled={!loaded} className="min-w-0 space-y-5">
      {loadFailed && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Could not load the settings, so editing is turned off. Refresh the page to try again.</p>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Business settings</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Only values entered here are shown publicly. Empty contact fields hide the related buttons. The approved pickup-city list is protected and cannot be edited here.
          </p>
        </div>
        <button className="btn btn-dark" onClick={savePublic} disabled={busy !== null || !loaded}>
          {busy === "pub" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />} Save business settings
        </button>
      </div>
      {statusBox}

      <Section id="company" title="Company">
        {input("Company name", pub.companyName, (v) => setP("companyName", v), { hint: "Appears in the header, footer and page titles. Never invented — leave empty until supplied." })}
        {input("Tagline", pub.tagline, (v) => setP("tagline", v))}
        <div className="sm:col-span-2">
          <p className="label">Company logo</p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="grid size-16 place-items-center overflow-hidden rounded-xl bg-surface ring-1 ring-line">{pub.logoUrl ? <img src={pub.logoUrl} alt="Current logo" className="size-full object-contain" /> : <span className="text-xs text-muted">None</span>}</div>
            <label className="btn btn-outline min-h-10 cursor-pointer">
              {uploading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <ImagePlus aria-hidden="true" className="size-4" />} Upload logo
              <input type="file" accept="image/jpeg,image/png,image/webp,image/svg+xml" className="sr-only" onChange={(e) => e.target.files?.[0] && void uploadLogo(e.target.files[0])} />
            </label>
            {pub.logoUrl && (
              <button className="btn btn-ghost" onClick={() => setP("logoUrl", "")}>
                Remove
              </button>
            )}
          </div>
        </div>
      </Section>

      <Section id="colors" title="Brand colors" hint="Applied across the whole website instantly. Keep enough contrast between text and background colors.">
        {(
          [
            ["navy", "Primary (Midnight Navy)"],
            ["blue", "Secondary (Royal Blue)"],
            ["gold", "Accent (Premium Gold)"],
            ["background", "Background"],
            ["text", "Main text"],
            ["muted", "Secondary text"],
          ] as const
        ).map(([k, label]) => (
          <Field key={k} label={label}>
            {({ id }) => (
              <div className="flex gap-2">
                <input aria-label={`${label} color picker`} type="color" className="h-12 w-14 cursor-pointer rounded-lg border border-line-strong bg-white p-1" value={pub.colors[k]} onChange={(e) => setIn("colors", k, e.target.value.toUpperCase())} />
                <input id={id} className="input font-mono uppercase" value={pub.colors[k]} maxLength={7} onChange={(e) => setIn("colors", k, e.target.value)} />
              </div>
            )}
          </Field>
        ))}
      </Section>

      <Section id="contact" title="Contact details" hint="Use international format for phone numbers, e.g. +914412345678. Leave blank to hide.">
        {input("Business mobile / phone", pub.contact.phone, (v) => setIn("contact", "phone", v), { placeholder: "+91XXXXXXXXXX" })}
        {input("WhatsApp number", pub.contact.whatsapp, (v) => setIn("contact", "whatsapp", v), { placeholder: "+91XXXXXXXXXX", hint: "Enables the floating WhatsApp button." })}
        {input("Email address", pub.contact.email, (v) => setIn("contact", "email", v), { type: "email" })}
        <Field label="Office address" className="sm:col-span-2">
          {({ id }) => <textarea id={id} rows={3} className="input min-h-24 py-2.5" value={pub.contact.address} onChange={(e) => setIn("contact", "address", e.target.value)} />}
        </Field>
        <Field label="Business hours" className="sm:col-span-2">
          {({ id }) => <textarea id={id} rows={2} className="input min-h-20 py-2.5" value={pub.contact.hours} onChange={(e) => setIn("contact", "hours", e.target.value)} />}
        </Field>
      </Section>

      <Section id="social" title="Social media links" hint="Full https:// URLs. Only filled links are displayed.">
        {(["facebook", "instagram", "youtube", "x", "linkedin"] as const).map((k) => input(k === "x" ? "X (Twitter)" : k[0]!.toUpperCase() + k.slice(1), pub.social[k], (v) => setIn("social", k, v), { placeholder: "https://" }))}
      </Section>

      <Section id="seo" title="SEO & homepage content">
        {input("Site title (≤ 70 chars)", pub.seo.siteTitle, (v) => setIn("seo", "siteTitle", v), { hint: "Leave empty to use the default." })}
        {input("Public site URL", pub.seo.siteUrl, (v) => setIn("seo", "siteUrl", v), { placeholder: "https://www.example.com", hint: "Used for canonical links." })}
        <Field label="Site description (≤ 170 chars)" className="sm:col-span-2">
          {({ id }) => <textarea id={id} rows={2} maxLength={170} className="input min-h-20 py-2.5" value={pub.seo.siteDescription} onChange={(e) => setIn("seo", "siteDescription", e.target.value)} />}
        </Field>
        {input("Social sharing image URL", pub.seo.ogImageUrl, (v) => setIn("seo", "ogImageUrl", v), { placeholder: "https://…/og.jpg", className: "sm:col-span-2", hint: "1200×630 recommended." })}
        {input("Homepage headline", pub.homepage.heroHeadline, (v) => setIn("homepage", "heroHeadline", v), { hint: "Empty = “Every Journey. Exceptional Comfort.”" })}
        {input("Homepage supporting text", pub.homepage.heroSubtext, (v) => setIn("homepage", "heroSubtext", v))}
      </Section>

      <section className="card p-5 sm:p-6" aria-labelledby="claims-h">
        <h2 id="claims-h" className="text-lg font-extrabold">
          Approved business claims
        </h2>
        <p className="mt-1 text-sm text-muted">Claims such as years of experience or certifications are shown publicly only when verified and ticked “Approved”. Do not add anything you cannot prove.</p>
        <ul className="mt-4 space-y-2">
          {pub.claims.map((c, i) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
              <input aria-label={`Claim ${i + 1} text`} className="input min-h-10 flex-1" value={c.text} onChange={(e) => setP("claims", pub.claims.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x)))} />
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="size-5 accent-blue" checked={c.approved} onChange={(e) => setP("claims", pub.claims.map((x) => (x.id === c.id ? { ...x, approved: e.target.checked } : x)))} /> Approved
              </label>
              <button aria-label={`Remove claim ${i + 1}`} className="btn btn-ghost min-h-10 px-3" onClick={() => setP("claims", pub.claims.filter((x) => x.id !== c.id))}>
                <Trash2 aria-hidden="true" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        {pub.claims.length < 12 && (
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newClaim.trim()) return;
              setP("claims", [...pub.claims, { id: Math.random().toString(36).slice(2, 10), text: newClaim.trim(), approved: false }]);
              setNewClaim("");
            }}
          >
            <label htmlFor="new-claim" className="sr-only">
              New claim
            </label>
            <input id="new-claim" className="input min-h-11" value={newClaim} maxLength={200} onChange={(e) => setNewClaim(e.target.value)} placeholder="Add a claim (unapproved by default)" />
            <button className="btn btn-outline">
              <Plus aria-hidden="true" className="size-4" /> Add
            </button>
          </form>
        )}
      </section>

      <section className="card p-5 sm:p-6" aria-labelledby="legal-h">
        <h2 id="legal-h" className="text-lg font-extrabold">
          Legal policy content
        </h2>
        <p className="mt-1 text-sm text-muted">
          Leave a policy empty to show the neutral draft. Use “## Heading”, “- bullet” and blank lines for paragraphs. <strong>Tick “Approved” only after the owner has reviewed it</strong> — until then the page shows a “Draft” notice and is hidden from search engines.
        </p>
        <div className="mt-4 space-y-5">
          {LEGAL.map(({ key, label }) => (
            <div key={key}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={`legal-${key}`} className="label mb-0">
                  {label}
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" className="size-5 accent-blue" checked={pub.legal[key].approved} onChange={(e) => setP("legal", { ...pub.legal, [key]: { ...pub.legal[key], approved: e.target.checked } })} /> Approved by owner
                </label>
              </div>
              <textarea id={`legal-${key}`} rows={7} maxLength={20000} className="input mt-2 py-2.5 font-mono text-sm" value={pub.legal[key].content} onChange={(e) => setP("legal", { ...pub.legal, [key]: { ...pub.legal[key], content: e.target.value } })} />
            </div>
          ))}
        </div>
      </section>

      <Section id="analytics" title="Analytics (optional)" hint="Loaded only after visitors accept analytics cookies. Never receives names, mobile numbers or booking details.">
        {input("Google Analytics 4 ID", pub.analytics.ga4Id, (v) => setIn("analytics", "ga4Id", v), { placeholder: "G-XXXXXXXXXX" })}
        {input("Google Tag Manager ID", pub.analytics.gtmId, (v) => setIn("analytics", "gtmId", v), { placeholder: "GTM-XXXXXXX" })}
        {input("Meta Pixel ID", pub.analytics.metaPixelId, (v) => setIn("analytics", "metaPixelId", v), { placeholder: "digits only" })}
      </Section>

      <div className="flex justify-end">
        <button className="btn btn-dark" onClick={savePublic} disabled={busy !== null || !loaded}>
          {busy === "pub" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />} Save business settings
        </button>
      </div>

      <hr className="border-line" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold">Notification preferences</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            Provider credentials (SMTP, MSG91, WhatsApp token) are stored in Firebase Secret Manager — never here. A channel only sends when its provider is configured; otherwise the notification is recorded as “skipped”. Nothing is ever shown as delivered unless the provider accepted it.
          </p>
        </div>
        <button className="btn btn-dark" onClick={saveNotif} disabled={busy !== null || !loaded}>
          {busy === "notif" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />} Save notifications
        </button>
      </div>

      <Section id="notif" title="Recipients & channels">
        <Field label="Admin alert emails (one per line)">{({ id }) => <textarea id={id} rows={3} className="input min-h-24 py-2.5" value={emails} onChange={(e) => setEmails(e.target.value)} />}</Field>
        <Field label="Admin mobiles for SMS/WhatsApp alerts (one per line)">{({ id }) => <textarea id={id} rows={3} className="input min-h-24 py-2.5" value={mobiles} onChange={(e) => setMobiles(e.target.value)} placeholder="+919876543210" />}</Field>
        {input("“From” email address", notif.emailFrom, (v) => setNotif((s) => ({ ...s, emailFrom: v })), { placeholder: "Bookings <bookings@example.com>", hint: "Must be allowed by your SMTP provider." })}
        {input("WhatsApp Business phone-number ID", notif.whatsappPhoneNumberId, (v) => setNotif((s) => ({ ...s, whatsappPhoneNumberId: v.replace(/\D/g, "") })))}
        <fieldset className="sm:col-span-2">
          <legend className="label">Enabled channels</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["adminEmail", "Email admins on new bookings"],
                ["adminSms", "SMS admins on new bookings"],
                ["adminWhatsapp", "WhatsApp admins on new bookings"],
                ["customerSms", "SMS customers (acknowledgment, quotation, confirmation, cancellation)"],
                ["customerWhatsapp", "WhatsApp customers (same events)"],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm font-semibold">
                <input type="checkbox" className="mt-0.5 size-5 accent-blue" checked={notif.channels[k]} onChange={(e) => setNotif((s) => ({ ...s, channels: { ...s.channels, [k]: e.target.checked } }))} /> {label}
              </label>
            ))}
            <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm font-semibold">
              <input type="checkbox" className="mt-0.5 size-5 accent-blue" checked={notif.remindersEnabled} onChange={(e) => setNotif((s) => ({ ...s, remindersEnabled: e.target.checked }))} /> Send pickup reminders 24h ahead (uses the channels above)
            </label>
          </div>
        </fieldset>
      </Section>

      <Section id="templates" title="DLT SMS & WhatsApp templates" hint="India requires DLT-registered sender IDs and templates for SMS, and Meta-approved templates for WhatsApp. Enter the approved template IDs / names. Variable order is documented in the README.">
        {[...TEMPLATE_TYPES, ["tracking_otp", "Tracking OTP (SMS) — enables OTP tracking"] as [string, string]].map(([type, label]) => (
          <div key={type} className="rounded-xl border border-line p-3 sm:col-span-2">
            <p className="text-sm font-bold text-navy">{label}</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label text-xs" htmlFor={`sms-${type}`}>
                  SMS template ID
                </label>
                <input id={`sms-${type}`} className="input min-h-10 font-mono text-sm" value={notif.smsTemplates[type] ?? ""} onChange={(e) => setNotif((s) => ({ ...s, smsTemplates: { ...s.smsTemplates, [type]: e.target.value.trim() } }))} />
              </div>
              {type !== "tracking_otp" && (
                <div>
                  <label className="label text-xs" htmlFor={`wa-${type}`}>
                    WhatsApp template name
                  </label>
                  <input id={`wa-${type}`} className="input min-h-10 font-mono text-sm" value={notif.whatsappTemplates[type] ?? ""} onChange={(e) => setNotif((s) => ({ ...s, whatsappTemplates: { ...s.whatsappTemplates, [type]: e.target.value.trim() } }))} />
                </div>
              )}
            </div>
          </div>
        ))}
      </Section>

      <div className="flex justify-end">
        <button className="btn btn-dark" onClick={saveNotif} disabled={busy !== null || !loaded}>
          {busy === "notif" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />} Save notifications
        </button>
      </div>
    </fieldset>
  );
}
