import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { ArrowDownUp, ChevronLeft, ChevronRight, Download, Loader2, Plus, RefreshCw, Search, X } from "lucide-react";
import { BOOKING_STATUSES, PICKUP_CITIES, STATUS_LABELS, VEHICLE_CATEGORIES } from "@shared";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fmtDateIst, fmtDateTimeIst, inr } from "@/lib/format";
import { BookingFilters, BookingRecord, DEFAULT_FILTERS } from "../data";
import { countBookings, fetchAllForExport, fetchBookingsPage, isSearching, PAGE_SIZE } from "../bookingQuery";
import { bookingsToCsv, downloadCsv } from "../csv";
import { useAdminAuth } from "../auth";
import { BookingDrawer } from "../components/BookingDrawer";
import { NewBookingModal } from "../components/NewBookingModal";

export default function Bookings() {
  const { can } = useAdminAuth();
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState<BookingFilters>(() => ({ ...DEFAULT_FILTERS, status: params.get("status") ?? "" }));
  const [draftQ, setDraftQ] = useState("");
  const [rows, setRows] = useState<BookingRecord[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const cursors = useRef<(QueryDocumentSnapshot<DocumentData> | undefined)[]>([undefined]);
  const lastDocs = useRef<QueryDocumentSnapshot<DocumentData>[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [creating, setCreating] = useState(false);
  const selected = params.get("b");
  const searching = isSearching(filters);

  const load = useCallback(
    async (pageIdx: number, f: BookingFilters) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchBookingsPage(f, cursors.current[pageIdx]);
        setRows(res.rows);
        lastDocs.current = res.docs;
        setHasMore(res.hasMore);
        setPage(pageIdx);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        setError(/index/i.test(msg) ? "This filter combination needs a Firestore index that hasn't been deployed yet (run: firebase deploy --only firestore:indexes)." : "Could not load bookings. Check your connection and permissions.");
        setRows([]);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const reload = useCallback(
    (f: BookingFilters) => {
      cursors.current = [undefined];
      void load(0, f);
      void countBookings(f).then(setTotal);
    },
    [load],
  );

  useEffect(() => reload(filters), [filters, reload]);

  function next() {
    const last = lastDocs.current[lastDocs.current.length - 1];
    if (!last) return;
    cursors.current[page + 1] = last;
    void load(page + 1, filters);
  }
  const prev = () => page > 0 && void load(page - 1, filters);
  const patch = (p: Partial<BookingFilters>) => setFilters((f) => ({ ...f, ...p }));
  const openBooking = (id: string | null) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (id) n.set("b", id);
      else n.delete("b");
      return n;
    });

  async function exportCsv() {
    setExporting(true);
    try {
      const all = await fetchAllForExport(filters);
      downloadCsv(`bookings-${new Date().toISOString().slice(0, 10)}.csv`, bookingsToCsv(all));
    } catch {
      setError("Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  const hasFilters = !!(filters.q || filters.status || filters.pickupCityId || filters.vehicleId || filters.from || filters.to);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Bookings</h1>
          <p className="text-sm text-muted" aria-live="polite">
            {total === null ? "" : `${total.toLocaleString("en-IN")} ${total === 1 ? "booking" : "bookings"}${hasFilters ? " match your filters" : ""}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-outline min-h-10" onClick={() => reload(filters)} disabled={loading}>
            <RefreshCw aria-hidden="true" className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          {can("manageBookings") && (
            <>
              <button className="btn btn-outline min-h-10" onClick={exportCsv} disabled={exporting}>
                {exporting ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Download aria-hidden="true" className="size-4" />} Export CSV
              </button>
              <button className="btn btn-primary min-h-10" onClick={() => setCreating(true)}>
                <Plus aria-hidden="true" className="size-4" /> New booking
              </button>
            </>
          )}
        </div>
      </div>

      <form
        role="search"
        className="card grid gap-3 p-4 lg:grid-cols-[2fr_1fr_1fr_1fr]"
        onSubmit={(e) => {
          e.preventDefault();
          patch({ q: draftQ });
        }}
      >
        <div className="lg:col-span-4">
          <label htmlFor="bk-search" className="label">
            Search by reference, customer name or mobile number
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
              <input id="bk-search" className="input pl-10" value={draftQ} onChange={(e) => setDraftQ(e.target.value)} placeholder="CAB-20261212-A7X9K2, Arun, 98765 43210" />
            </div>
            <button className="btn btn-dark">Search</button>
            {(filters.q || draftQ) && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setDraftQ("");
                  patch({ q: "" });
                }}
              >
                <X aria-hidden="true" className="size-4" /> Clear
              </button>
            )}
          </div>
          {searching && <p className="mt-1.5 text-xs text-muted">Search ignores the filters below. Clear the search to filter again.</p>}
        </div>

        <Select label="Status" value={filters.status} disabled={searching} onChange={(v) => patch({ status: v })} options={[["", "All statuses"], ...BOOKING_STATUSES.map((s) => [s, STATUS_LABELS[s]] as [string, string])]} />
        <Select label="Pickup city" value={filters.pickupCityId} disabled={searching} onChange={(v) => patch({ pickupCityId: v })} options={[["", "All cities"], ...PICKUP_CITIES.map((c) => [c.id, c.name] as [string, string])]} />
        <Select label="Vehicle" value={filters.vehicleId} disabled={searching} onChange={(v) => patch({ vehicleId: v })} options={[["", "All vehicles"], ...VEHICLE_CATEGORIES.map((c) => [c.id, c.name] as [string, string])]} />
        <div className="grid grid-cols-2 gap-2">
          <Select label="Sort / date by" value={`${filters.basis}:${filters.dir}`} disabled={searching} onChange={(v) => patch({ basis: v.split(":")[0] as BookingFilters["basis"], dir: v.split(":")[1] as BookingFilters["dir"] })} options={[["createdAt:desc", "Newest created"], ["createdAt:asc", "Oldest created"], ["pickupAt:asc", "Pickup soonest"], ["pickupAt:desc", "Pickup latest"]]} />
          <div />
        </div>
        <div>
          <label className="label" htmlFor="bk-from">
            From ({filters.basis === "pickupAt" ? "pickup" : "created"} date)
          </label>
          <input id="bk-from" type="date" className="input" disabled={searching} value={filters.from} onChange={(e) => patch({ from: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="bk-to">
            To
          </label>
          <input id="bk-to" type="date" className="input" disabled={searching} value={filters.to} onChange={(e) => patch({ to: e.target.value })} />
        </div>
        <div className="flex items-end lg:col-span-2">
          {hasFilters && (
            <button
              type="button"
              className="btn btn-ghost min-h-12"
              onClick={() => {
                setDraftQ("");
                setFilters(DEFAULT_FILTERS);
              }}
            >
              <X aria-hidden="true" className="size-4" /> Reset all filters
            </button>
          )}
        </div>
      </form>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-900">
          {error}
        </p>
      )}

      {/* Desktop table */}
      <div className="card hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[68rem] text-left text-sm">
          <caption className="sr-only">Bookings, {filters.basis === "pickupAt" ? "sorted by pickup time" : "sorted by creation time"}</caption>
          <thead className="border-b border-line bg-surface text-xs uppercase tracking-wider text-muted">
            <tr>
              {["Reference", "Customer", "Mobile", "Pickup city", "Drop location", "Pickup (IST)", "Vehicle", "Quotation", "Status", "Created", ""].map((h, i) => (
                <th key={i} scope="col" className="px-3 py-3 font-bold">
                  {h || <span className="sr-only">Actions</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading && rows.length === 0 && Array.from({ length: 6 }).map((_, i) => (
              <tr key={i}>
                <td colSpan={11} className="px-3 py-3">
                  <div className="skeleton h-6 w-full" />
                </td>
              </tr>
            ))}
            {rows.map((b) => (
              <tr key={b.id} className="hover:bg-blue-tint/50">
                <td className="whitespace-nowrap px-3 py-3 font-mono font-semibold">{b.reference}</td>
                <td className="px-3 py-3 font-semibold text-navy">{b.fullName}</td>
                <td className="whitespace-nowrap px-3 py-3">{b.mobile}</td>
                <td className="px-3 py-3">{b.pickupCityName}</td>
                <td className="max-w-[14rem] truncate px-3 py-3" title={b.dropLocation}>
                  {b.dropLocation}
                </td>
                <td className="whitespace-nowrap px-3 py-3">{fmtDateTimeIst(b.pickupAt)}</td>
                <td className="whitespace-nowrap px-3 py-3">{b.vehicleName}</td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold">{b.quotationAmount !== null ? inr(b.quotationAmount) : <span className="text-muted">—</span>}</td>
                <td className="px-3 py-3">
                  <StatusBadge status={b.status} short />
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-muted">{fmtDateIst(b.createdAt)}</td>
                <td className="px-3 py-3">
                  <button className="btn btn-outline min-h-9 px-3" onClick={() => openBooking(b.id)} aria-label={`Open booking ${b.reference}`}>
                    Open
                  </button>
                </td>
              </tr>
            ))}
            {!loading && rows.length === 0 && !error && (
              <tr>
                <td colSpan={11} className="px-3 py-12 text-center text-muted">
                  No bookings found{hasFilters ? " for these filters" : " yet"}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="space-y-3 lg:hidden">
        {rows.map((b) => (
          <li key={b.id} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-sm font-bold">{b.reference}</p>
                <p className="font-semibold text-navy">{b.fullName}</p>
              </div>
              <StatusBadge status={b.status} short />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <div><dt className="text-xs text-muted">Pickup</dt><dd className="font-semibold">{b.pickupCityName}</dd></div>
              <div><dt className="text-xs text-muted">Vehicle</dt><dd className="font-semibold">{b.vehicleName}</dd></div>
              <div className="col-span-2"><dt className="text-xs text-muted">Drop</dt><dd className="break-words font-semibold">{b.dropLocation}</dd></div>
              <div className="col-span-2"><dt className="text-xs text-muted">When (IST)</dt><dd className="font-semibold">{fmtDateTimeIst(b.pickupAt)}</dd></div>
              {b.quotationAmount !== null && <div><dt className="text-xs text-muted">Quotation</dt><dd className="font-semibold">{inr(b.quotationAmount)}</dd></div>}
              <div><dt className="text-xs text-muted">Mobile</dt><dd className="font-semibold">{b.mobile}</dd></div>
            </dl>
            <button className="btn btn-dark mt-3 w-full" onClick={() => openBooking(b.id)}>
              Open booking
            </button>
          </li>
        ))}
        {!loading && rows.length === 0 && !error && <li className="card p-8 text-center text-muted">No bookings found.</li>}
      </ul>

      <nav aria-label="Pagination" className="flex items-center justify-between">
        <button className="btn btn-outline min-h-10" onClick={prev} disabled={page === 0 || loading}>
          <ChevronLeft aria-hidden="true" className="size-4" /> Previous
        </button>
        <span className="text-sm text-muted">
          Page {page + 1}
          {total !== null && ` of ${Math.max(1, Math.ceil(total / PAGE_SIZE))}`}
        </span>
        <button className="btn btn-outline min-h-10" onClick={next} disabled={!hasMore || loading}>
          Next <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </nav>
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <ArrowDownUp aria-hidden="true" className="size-3.5" /> CSV export includes up to 2,000 records matching the current filters.
      </p>

      <BookingDrawer bookingId={selected} onClose={() => openBooking(null)} />
      <NewBookingModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false);
          reload(filters);
          openBooking(id);
        }}
      />
    </div>
  );
}

function Select({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; disabled?: boolean }) {
  const id = `sel-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select id={id} className="input" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}
