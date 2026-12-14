import { useEffect, useState } from "react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { Bell, Car, CarFront, LayoutDashboard, ListChecks, LogOut, Menu, Settings, ShieldCheck, X, ExternalLink } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { cx } from "@/lib/format";
import { fs } from "./data";
import { useAdminAuth } from "./auth";

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/bookings", label: "Bookings", icon: ListChecks },
  { to: "/admin/fleet", label: "Fleet", icon: CarFront },
  { to: "/admin/activity", label: "Activity", icon: Bell, badge: true },
  { to: "/admin/settings", label: "Business settings", icon: Settings, ownerOnly: true },
  { to: "/admin/security", label: "Account security", icon: ShieldCheck },
] as const;

/** Route guard + shell. Hiding routes is only UX — every privileged operation is re-authorised on the server. */
export function AdminLayout() {
  const { ready, user, role, signOut, can } = useAdminAuth();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  useSeo({ title: "Admin Console", description: "Administration", path: "/admin", noindex: true });

  useEffect(() => setOpen(false), [loc.pathname]);

  // Unread dashboard notifications (live)
  useEffect(() => {
    if (!user || !role) return;
    let unsub: (() => void) | undefined;
    let dead = false;
    (async () => {
      const { db, collection, query, where, limit, onSnapshot } = await fs();
      if (dead) return;
      unsub = onSnapshot(
        query(collection(db, "notifications"), where("channel", "==", "dashboard"), where("read", "==", false), limit(50)),
        (s) => setUnread(s.size),
        () => undefined,
      );
    })().catch(() => undefined);
    return () => {
      dead = true;
      unsub?.();
    };
  }, [user, role]);

  if (!ready)
    return (
      <div className="grid min-h-dvh place-items-center" role="status" aria-label="Loading">
        <div className="skeleton h-10 w-48" />
      </div>
    );
  if (!user || !role) return <Navigate to="/admin/login" replace state={{ from: loc.pathname + loc.search }} />;

  const nav = (
    <nav aria-label="Admin" className="flex flex-col gap-1 p-3">
      {NAV.filter((n) => !("ownerOnly" in n && n.ownerOnly) || can("manageSettings")).map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={"end" in n ? n.end : false}
          className={({ isActive }) => cx("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition", isActive ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white")}
        >
          <n.icon aria-hidden="true" className="size-[18px]" />
          {n.label}
          {"badge" in n && unread > 0 && (
            <span className="ml-auto grid min-w-6 place-items-center rounded-full bg-gold px-1.5 py-0.5 text-xs font-extrabold text-navy" aria-label={`${unread} unread notifications`}>
              {unread >= 50 ? "50+" : unread}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[16rem_1fr]">
      <a href="#admin-main" className="sr-only z-[100] rounded-lg bg-white px-4 py-3 font-semibold text-navy focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <aside className="on-dark no-print hidden bg-navy lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto">
        <div className="flex items-center gap-3 px-5 py-5 text-white">
          <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-gold">
            <Car aria-hidden="true" className="size-5" />
          </span>
          <span className="font-display font-extrabold">Admin Console</span>
        </div>
        {nav}
      </aside>

      {/* Mobile top bar + drawer */}
      <header className="on-dark no-print sticky top-0 z-40 flex items-center justify-between bg-navy px-4 py-3 text-white lg:hidden">
        <span className="flex items-center gap-2 font-display font-extrabold">
          <Car aria-hidden="true" className="size-5 text-gold" /> Admin Console
        </span>
        <button className="grid size-11 place-items-center rounded-xl hover:bg-white/10" aria-expanded={open} aria-controls="admin-mobile-nav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </header>
      {open && (
        <div id="admin-mobile-nav" className="on-dark no-print z-30 bg-navy lg:hidden">
          {nav}
        </div>
      )}

      <div className="min-w-0">
        <div className="no-print flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 sm:px-6">
          <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-sm font-semibold text-blue hover:underline">
            View website <ExternalLink aria-hidden="true" className="size-3.5" />
          </a>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:inline">
              {user.email} · <span className="font-bold capitalize text-navy">{role}</span>
            </span>
            <button className="btn btn-outline min-h-10" onClick={() => void signOut()}>
              <LogOut aria-hidden="true" className="size-4" /> Sign out
            </button>
          </div>
        </div>
        <main id="admin-main" tabIndex={-1} className="mx-auto max-w-[96rem] p-4 outline-none sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
