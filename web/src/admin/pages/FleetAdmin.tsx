import { useEffect, useState } from "react";
import { CheckCircle2, ImagePlus, Loader2, Save } from "lucide-react";
import { VEHICLE_CATEGORIES, vehicleSettingsSchema, VehicleDoc, VehicleId } from "@shared";
import { VehicleArt } from "@/components/vehicle/VehicleArt";
import { Field } from "@/components/ui/Field";
import { api, ApiError } from "@/lib/api";
import { getStorageInstance } from "@/lib/firebase";
import { fs } from "../data";
import { useAdminAuth } from "../auth";

interface Form {
  imageUrl: string;
  description: string;
  seatingCapacity: string;
  amenities: string;
  available: boolean;
  displayOrder: string;
}

const emptyForm = (order: number): Form => ({ imageUrl: "", description: "", seatingCapacity: "", amenities: "", available: true, displayOrder: String(order) });

export default function FleetAdmin() {
  const { can } = useAdminAuth();
  const [docs, setDocs] = useState<Map<string, VehicleDoc>>(new Map());
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  async function load() {
    const { db, collection, getDocs } = await fs();
    const snap = await getDocs(collection(db, "vehicles"));
    const m = new Map<string, VehicleDoc>();
    snap.forEach((d) => m.set(d.id, d.data() as VehicleDoc));
    setDocs(m);
    setLoaded(true);
  }
  useEffect(() => {
    void load().catch(() => setLoadFailed(true));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">Fleet management</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          The six vehicle categories are fixed. Enter <strong>only verified</strong> seating capacity and amenities — anything left empty is not shown to customers. Photos replace the built-in illustrations once uploaded.
        </p>
      </div>
      {!can("manageFleet") && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">You have read-only access.</p>}
      {loadFailed && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Could not load the fleet details, so editing is turned off. Refresh the page to try again.</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        {VEHICLE_CATEGORIES.map((c) => (
          <VehicleEditor key={c.id} id={c.id} name={c.name} defaultOrder={c.order} doc={docs.get(c.id)} loaded={loaded} readOnly={!can("manageFleet")} onSaved={load} />
        ))}
      </div>
    </div>
  );
}

function VehicleEditor({ id, name, defaultOrder, doc, loaded, readOnly, onSaved }: { id: VehicleId; name: string; defaultOrder: number; doc?: VehicleDoc; loaded: boolean; readOnly: boolean; onSaved: () => Promise<void> }) {
  const [f, setF] = useState<Form>(emptyForm(defaultOrder));
  const [errs, setErrs] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  // Editing stays off until the stored values are in the form, or they would overwrite what was typed.
  const [ready, setReady] = useState(false);
  // Re-fill only when this vehicle's stored data changes, so saving one card keeps unsaved edits in the others.
  const stored = loaded ? JSON.stringify(doc ?? null) : "";

  useEffect(() => {
    if (!stored) return;
    const doc = JSON.parse(stored) as VehicleDoc | null;
    setF({
      imageUrl: doc?.imageUrl ?? "",
      description: doc?.description ?? "",
      seatingCapacity: doc?.seatingCapacity ? String(doc.seatingCapacity) : "",
      amenities: (doc?.amenities ?? []).join("\n"),
      available: doc?.available ?? true,
      displayOrder: String(doc?.displayOrder ?? defaultOrder),
    });
    setReady(true);
  }, [stored, defaultOrder]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));

  async function upload(file: File) {
    setMsg(null);
    if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return setMsg({ ok: false, text: "Please choose a JPG, PNG, WebP or AVIF image." });
    if (file.size > 5 * 1024 * 1024) return setMsg({ ok: false, text: "Image must be smaller than 5 MB." });
    setUploading(true);
    try {
      const [storage, st] = await Promise.all([getStorageInstance(), import("firebase/storage")]);
      const safe = file.name.replace(/[^\w.-]+/g, "_").slice(-60);
      const r = st.ref(storage, `vehicle-images/${id}/${Date.now()}-${safe}`);
      await st.uploadBytes(r, file, { contentType: file.type });
      set("imageUrl", await st.getDownloadURL(r));
      setMsg({ ok: true, text: "Image uploaded. Click Save to publish it." });
    } catch {
      setMsg({ ok: false, text: "Upload failed. Check your permissions and try again." });
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setMsg(null);
    const payload = {
      vehicleId: id,
      imageUrl: f.imageUrl.trim(),
      description: f.description.trim(),
      seatingCapacity: f.seatingCapacity.trim() ? Number(f.seatingCapacity) : null,
      amenities: f.amenities.split("\n").map((s) => s.trim()).filter(Boolean),
      available: f.available,
      displayOrder: Number(f.displayOrder),
    };
    const parsed = vehicleSettingsSchema.safeParse(payload);
    if (!parsed.success) return setErrs(parsed.error.issues.map((i) => `${String(i.path[0] ?? "")}: ${i.message}`));
    setErrs([]);
    setBusy(true);
    try {
      await api.adminUpdateVehicle(parsed.data);
      await onSaved();
      setMsg({ ok: true, text: "Saved. The public site will show these details." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? e.message : "Could not save." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-5" aria-labelledby={`v-${id}`}>
      <div className="flex items-start gap-4">
        <div className="grid h-24 w-36 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface ring-1 ring-line">{f.imageUrl ? <img src={f.imageUrl} alt={`${name} preview`} className="size-full object-cover" /> : <VehicleArt id={id} className="size-full" />}</div>
        <div className="min-w-0">
          <h2 id={`v-${id}`} className="text-lg font-extrabold">
            {name}
          </h2>
          {!doc && loaded && <p className="text-xs text-muted">Not configured yet — public site uses defaults.</p>}
          {!readOnly && (
            <label className="btn btn-outline mt-2 min-h-10 cursor-pointer text-sm">
              {uploading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <ImagePlus aria-hidden="true" className="size-4" />} {f.imageUrl ? "Replace photo" : "Upload photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" disabled={uploading || !ready} onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
            </label>
          )}
        </div>
      </div>

      <fieldset disabled={readOnly || busy || !ready} className="mt-4 grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">{name} settings</legend>
        <Field label="Verified seating capacity" hint="Leave empty to hide." className="sm:col-span-1">
          {({ id: fid, describedBy }) => <input id={fid} className="input" inputMode="numeric" value={f.seatingCapacity} onChange={(e) => set("seatingCapacity", e.target.value.replace(/\D/g, ""))} aria-describedby={describedBy} />}
        </Field>
        <Field label="Display order (1–99)">
          {({ id: fid }) => <input id={fid} className="input" inputMode="numeric" value={f.displayOrder} onChange={(e) => set("displayOrder", e.target.value.replace(/\D/g, ""))} />}
        </Field>
        <Field label="Description" className="sm:col-span-2" hint="Leave empty to use the default description.">
          {({ id: fid, describedBy }) => <textarea id={fid} rows={2} maxLength={400} className="input min-h-20 py-2.5" value={f.description} onChange={(e) => set("description", e.target.value)} aria-describedby={describedBy} />}
        </Field>
        <Field label="Verified amenities (one per line)" className="sm:col-span-2">
          {({ id: fid }) => <textarea id={fid} rows={3} className="input min-h-24 py-2.5" value={f.amenities} onChange={(e) => set("amenities", e.target.value)} placeholder="e.g. Air conditioning" />}
        </Field>
        <label className="flex items-center gap-3 sm:col-span-2">
          <input type="checkbox" className="size-5 accent-blue" checked={f.available} onChange={(e) => set("available", e.target.checked)} />
          <span className="text-sm font-semibold text-navy">Available for booking requests</span>
        </label>
      </fieldset>

      {errs.length > 0 && (
        <ul role="alert" className="mt-3 list-disc rounded-xl bg-red-50 p-3 pl-7 text-sm text-red-900">
          {errs.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`mt-3 flex items-center gap-2 rounded-xl p-3 text-sm font-semibold ${msg.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}>
          {msg.ok && <CheckCircle2 aria-hidden="true" className="size-4" />} {msg.text}
        </p>
      )}
      {!readOnly && (
        <button className="btn btn-dark mt-4" onClick={save} disabled={busy || uploading || !ready}>
          {busy ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />} Save {name}
        </button>
      )}
    </section>
  );
}
