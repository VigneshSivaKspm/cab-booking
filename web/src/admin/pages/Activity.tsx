import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Bell, CarFront, CheckCheck, FileClock, Mail, MessageSquareText, RefreshCw } from "lucide-react";
import { fmtDateTimeIst, cx } from "@/lib/format";
import { fs } from "../data";
import { useAdminAuth } from "../auth";

type Tab = "notifications" | "enquiries" | "applications" | "audit";

interface NotificationRow {
  id: string;
  type: string;
  channel: string;
  audience: string;
  title: string;
  body: string | null;
  status: string;
  read: boolean;
  reference: string | null;
  bookingId: string | null;
  error?: string;
  createdAt: Date;
}

interface EnquiryRow {
  id: string;
  name: string;
  mobile: string;
  message: string;
  createdAt: Date;
}

interface ApplicationRow {
  id: string;
  name: string;
  email: string;
  mobile: string;
  experienceYears: number;
  licenseNumber: string;
  vehicleName: string | null;
  manufactureYear: number | null;
  createdAt: Date;
}

interface AuditRow {
  id: string;
  action: string;
  actorEmail: string;
  actorRole: string;
  reference: string | null;
  createdAt: Date;
}

const toDate = (t: { toDate?: () => Date } | null | undefined) => (t?.toDate ? t.toDate() : new Date(0));

const STATUS_STYLE: Record<string, string> = {
  sent: "bg-emerald-50 text-emerald-900 ring-emerald-300",
  delivered: "bg-emerald-50 text-emerald-900 ring-emerald-300",
  pending: "bg-amber-50 text-amber-900 ring-amber-300",
  failed: "bg-red-50 text-red-900 ring-red-300",
  skipped: "bg-slate-100 text-slate-700 ring-slate-300",
};

export default function Activity() {
  const { can } = useAdminAuth();
  const [tab, setTab] = useState<Tab>("notifications");
  const [notes, setNotes] = useState<NotificationRow[]>([]);
  const [enq, setEnq] = useState<EnquiryRow[]>([]);
  const [apps, setApps] = useState<ApplicationRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { db, collection, query, orderBy, limit, getDocs } = await fs();
      if (tab === "notifications") {
        const s = await getDocs(query(collection(db, "notifications"), orderBy("createdAt", "desc"), limit(100)));
        setNotes(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRow, "id" | "createdAt">), createdAt: toDate(d.data().createdAt) })));
      } else if (tab === "enquiries") {
        const s = await getDocs(query(collection(db, "contact_enquiries"), orderBy("createdAt", "desc"), limit(100)));
        setEnq(s.docs.map((d) => ({ id: d.id, name: d.data().name, mobile: d.data().mobile, message: d.data().message, createdAt: toDate(d.data().createdAt) })));
      } else if (tab === "applications") {
        const s = await getDocs(query(collection(db, "partner_applications"), orderBy("createdAt", "desc"), limit(100)));
        setApps(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApplicationRow, "id" | "createdAt">), createdAt: toDate(d.data().createdAt) })));
      } else {
        const s = await getDocs(query(collection(db, "audit_logs"), orderBy("createdAt", "desc"), limit(100)));
        setAudit(s.docs.map((d) => ({ id: d.id, action: d.data().action, actorEmail: d.data().actorEmail, actorRole: d.data().actorRole, reference: d.data().reference ?? null, createdAt: toDate(d.data().createdAt) })));
      }
    } catch {
      setError("Could not load this list. You may not have permission, or you are offline.");
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markRead(id: string) {
    const { db, doc, updateDoc } = await fs();
    await updateDoc(doc(db, "notifications", id), { read: true });
    setNotes((n) => n.map((x) => (x.id === id ? { ...x, read: true } : x)));
  }

  const tabs: { id: Tab; label: string; icon: typeof Bell; show: boolean }[] = [
    { id: "notifications", label: "Notifications", icon: Bell, show: true },
    { id: "enquiries", label: "Enquiries", icon: MessageSquareText, show: true },
    { id: "applications", label: "Vehicle applications", icon: CarFront, show: can("manageFleet") },
    { id: "audit", label: "Audit log", icon: FileClock, show: can("readAudit") },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Activity</h1>
        <button className="btn btn-outline min-h-10" onClick={() => void load()} disabled={loading}>
          <RefreshCw aria-hidden="true" className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>
      <div role="tablist" aria-label="Activity" className="flex gap-1 overflow-x-auto rounded-xl bg-white p-1 ring-1 ring-line">
        {tabs.filter((t) => t.show).map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cx("flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-bold transition", tab === t.id ? "bg-navy text-white" : "text-navy hover:bg-navy/5")}>
            <t.icon aria-hidden="true" className="size-4" /> {t.label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-900">
          {error}
        </p>
      )}

      {tab === "notifications" && (
        <ul className="card divide-y divide-line" aria-label="Notifications">
          {notes.map((n) => (
            <li key={n.id} className={cx("flex flex-wrap items-start justify-between gap-3 p-4", !n.read && n.channel === "dashboard" && "bg-blue-tint/60")}>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-navy">
                  {n.channel === "dashboard" ? <Bell aria-hidden="true" className="size-4 text-blue" /> : <Mail aria-hidden="true" className="size-4 text-muted" />}
                  {n.title}
                  <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted ring-1 ring-line">{n.channel}</span>
                  <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-bold ring-1", STATUS_STYLE[n.status] ?? STATUS_STYLE.pending)}>{n.status}</span>
                </p>
                {n.body && <p className="mt-1 whitespace-pre-line text-sm text-ink">{n.body}</p>}
                {n.error && <p className="mt-1 text-xs text-muted">{n.error}</p>}
                <p className="mt-1 text-xs text-muted">
                  {n.audience === "customer" ? "To customer" : "To admin"} · {fmtDateTimeIst(n.createdAt)}
                </p>
              </div>
              <div className="flex gap-2">
                {n.bookingId && (
                  <Link to={`/admin/bookings?b=${n.bookingId}`} className="btn btn-outline min-h-9 px-3 text-sm">
                    Open
                  </Link>
                )}
                {n.channel === "dashboard" && !n.read && (
                  <button className="btn btn-ghost min-h-9 px-3 text-sm" onClick={() => void markRead(n.id)}>
                    <CheckCheck aria-hidden="true" className="size-4" /> Mark read
                  </button>
                )}
              </div>
            </li>
          ))}
          {!loading && notes.length === 0 && <li className="p-10 text-center text-sm text-muted">No notifications yet.</li>}
        </ul>
      )}

      {tab === "enquiries" && (
        <ul className="card divide-y divide-line" aria-label="Contact enquiries">
          {enq.map((e) => (
            <li key={e.id} className="p-4">
              <p className="flex flex-wrap items-baseline gap-x-3 text-sm">
                <strong className="text-navy">{e.name}</strong>
                <a href={`tel:${e.mobile}`} className="font-semibold text-blue hover:underline">
                  {e.mobile}
                </a>
                <span className="text-xs text-muted">{fmtDateTimeIst(e.createdAt)}</span>
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink">{e.message}</p>
            </li>
          ))}
          {!loading && enq.length === 0 && <li className="p-10 text-center text-sm text-muted">No enquiries yet.</li>}
        </ul>
      )}

      {tab === "applications" && (
        <ul className="card divide-y divide-line" aria-label="Vehicle applications">
          {apps.map((a) => (
            <li key={a.id} className="p-4">
              <p className="flex flex-wrap items-baseline gap-x-3 text-sm">
                <strong className="text-navy">{a.name}</strong>
                <a href={`tel:${a.mobile}`} className="font-semibold text-blue hover:underline">
                  {a.mobile}
                </a>
                <a href={`mailto:${a.email}`} className="break-all font-semibold text-blue hover:underline">
                  {a.email}
                </a>
                <span className="text-xs text-muted">{fmtDateTimeIst(a.createdAt)}</span>
              </p>
              <p className="mt-1.5 text-sm text-ink">
                License <span className="font-mono">{a.licenseNumber}</span> · {a.experienceYears} years of experience · {a.vehicleName ?? "Vehicle type not given"}
                {a.manufactureYear ? ` (${a.manufactureYear})` : ""}
              </p>
            </li>
          ))}
          {!loading && apps.length === 0 && <li className="p-10 text-center text-sm text-muted">No applications yet.</li>}
        </ul>
      )}

      {tab === "audit" && (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Audit log</caption>
            <thead className="border-b border-line bg-surface text-xs uppercase tracking-wider text-muted">
              <tr>
                {["When (IST)", "Action", "By", "Booking"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {audit.map((a) => (
                <tr key={a.id}>
                  <td className="whitespace-nowrap px-4 py-2.5">{fmtDateTimeIst(a.createdAt)}</td>
                  <td className="px-4 py-2.5 font-semibold">{a.action}</td>
                  <td className="px-4 py-2.5">
                    {a.actorEmail} <span className="text-xs text-muted">({a.actorRole})</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">{a.reference ?? "—"}</td>
                </tr>
              ))}
              {!loading && audit.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-10 text-center text-muted">
                    No audit entries yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
