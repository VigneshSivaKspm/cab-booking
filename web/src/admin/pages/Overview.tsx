import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { CalendarClock, CalendarDays, CheckCheck, CircleDashed, FileText, Hourglass, Inbox, Ban, XCircle, BadgeCheck, RefreshCw, TrendingUp } from "lucide-react";
import type { BookingStatus, DashboardStats } from "@shared";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api, ApiError } from "@/lib/api";
import { fmtDateTimeIst } from "@/lib/format";
import { fs } from "../data";
import { BarList, ColumnChart, StatusDistribution } from "../components/charts";

const CARDS: { key: keyof DashboardStats["totals"]; label: string; icon: typeof Inbox; status?: BookingStatus }[] = [
  { key: "total", label: "Total Bookings", icon: Inbox },
  { key: "today", label: "Today’s Bookings", icon: CalendarDays },
  { key: "upcoming", label: "Upcoming Bookings", icon: CalendarClock },
  { key: "pending", label: "Pending Requests", icon: Hourglass, status: "pending" },
  { key: "under_review", label: "Under Review", icon: CircleDashed, status: "under_review" },
  { key: "quotation_provided", label: "Quotation Provided", icon: FileText, status: "quotation_provided" },
  { key: "confirmed", label: "Confirmed", icon: BadgeCheck, status: "confirmed" },
  { key: "completed", label: "Completed", icon: CheckCheck, status: "completed" },
  { key: "cancelled", label: "Cancelled", icon: Ban, status: "cancelled" },
  { key: "rejected", label: "Rejected", icon: XCircle, status: "rejected" },
];

export default function Overview() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const first = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setStats(await api.adminDashboardStats());
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load dashboard figures.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Real-time: refresh the figures whenever the newest booking changes or a new one arrives.
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let dead = false;
    (async () => {
      const { db, collection, query, orderBy, limit, onSnapshot } = await fs();
      if (dead) return;
      unsub = onSnapshot(query(collection(db, "bookings"), orderBy("updatedAt", "desc"), limit(1)), () => {
        if (first.current) {
          first.current = false;
          return;
        }
        void load();
      });
    })().catch(() => undefined);
    return () => {
      dead = true;
      unsub?.();
    };
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Dashboard</h1>
          <p className="text-sm text-muted">{stats ? `Live data · updated ${fmtDateTimeIst(stats.generatedAt)}` : "Loading…"}</p>
        </div>
        <button className="btn btn-outline min-h-10" onClick={() => void load()} disabled={loading}>
          <RefreshCw aria-hidden="true" className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-900">
          {error}
        </p>
      )}

      <section aria-label="Booking totals" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {CARDS.map((c) => {
          const value = stats?.totals[c.key];
          const body = (
            <>
              <span className="grid size-9 place-items-center rounded-xl bg-blue-tint text-blue">
                <c.icon aria-hidden="true" className="size-[18px]" />
              </span>
              <p className="mt-3 text-3xl font-extrabold tabular-nums text-navy">{value === undefined ? <span className="skeleton inline-block h-8 w-12 align-middle" /> : value.toLocaleString("en-IN")}</p>
              <p className="mt-0.5 text-sm font-semibold text-muted">{c.label}</p>
            </>
          );
          return c.status ? (
            <Link key={c.key} to={`/admin/bookings?status=${c.status}`} className="card block p-4 transition hover:-translate-y-0.5 hover:shadow-lift">
              {body}
            </Link>
          ) : (
            <div key={c.key} className="card p-4">
              {body}
            </div>
          );
        })}
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card p-5" aria-labelledby="ov-recent">
          <div className="flex items-center justify-between">
            <h2 id="ov-recent" className="text-base font-extrabold">
              Recent bookings
            </h2>
            <Link to="/admin/bookings" className="text-sm font-semibold text-blue hover:underline">
              View all
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {stats?.recent.map((b) => (
              <li key={b.id}>
                <Link to={`/admin/bookings?b=${b.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg py-3 hover:bg-blue-tint/50">
                  <span className="min-w-0">
                    <span className="block font-mono text-sm font-bold">{b.reference}</span>
                    <span className="block truncate text-sm text-muted">
                      {b.customerName} · {b.pickupCityName} · {b.vehicleName}
                    </span>
                  </span>
                  <StatusBadge status={b.status} short />
                </Link>
              </li>
            ))}
            {stats && stats.recent.length === 0 && <li className="py-8 text-center text-sm text-muted">No bookings yet. New requests will appear here instantly.</li>}
          </ul>
        </section>

        <section className="card p-5" aria-labelledby="ov-sched">
          <h2 id="ov-sched" className="flex items-center gap-2 text-base font-extrabold">
            <CalendarClock aria-hidden="true" className="size-5 text-blue" /> Upcoming pickup schedule
          </h2>
          <ul className="mt-3 divide-y divide-line">
            {stats?.upcomingPickups.map((b) => (
              <li key={b.id}>
                <Link to={`/admin/bookings?b=${b.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg py-3 hover:bg-blue-tint/50">
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-navy">{fmtDateTimeIst(b.pickupAt)}</span>
                    <span className="block truncate text-sm text-muted">
                      {b.pickupCityName} · {b.vehicleName} · {b.customerName}
                    </span>
                  </span>
                  <StatusBadge status={b.status} short />
                </Link>
              </li>
            ))}
            {stats && stats.upcomingPickups.length === 0 && <li className="py-8 text-center text-sm text-muted">No upcoming pickups.</li>}
          </ul>
        </section>

        <section className="card p-5 xl:col-span-2" aria-labelledby="ov-trend">
          <h2 id="ov-trend" className="flex items-center gap-2 text-base font-extrabold">
            <TrendingUp aria-hidden="true" className="size-5 text-blue" /> Monthly booking trend <span className="text-xs font-semibold text-muted">(last 12 months, by request date)</span>
          </h2>
          <div className="mt-3">{stats && <ColumnChart data={stats.monthly} label="Bookings per month for the last 12 months" />}</div>
        </section>

        <section className="card p-5" aria-labelledby="ov-veh">
          <h2 id="ov-veh" className="text-base font-extrabold">
            Vehicle category demand
          </h2>
          <div className="mt-4">{stats && <BarList items={stats.byVehicle} />}</div>
        </section>

        <section className="card p-5" aria-labelledby="ov-city">
          <h2 id="ov-city" className="text-base font-extrabold">
            Pickup city demand <span className="text-xs font-semibold text-muted">(top 10)</span>
          </h2>
          <div className="mt-4">{stats && <BarList items={stats.byCity.slice(0, 10)} />}</div>
        </section>

        <section className="card p-5 xl:col-span-2" aria-labelledby="ov-dist">
          <h2 id="ov-dist" className="text-base font-extrabold">
            Booking status distribution
          </h2>
          <div className="mt-4">{stats && <StatusDistribution totals={stats.totals} />}</div>
        </section>
      </div>
      {stats && <p className="text-xs text-muted">Trends and demand cover the last {stats.windowDays} days of real booking data.</p>}
    </div>
  );
}
