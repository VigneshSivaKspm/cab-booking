import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router";
import { Menu, Phone, X } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { displayPhone, telHref } from "@/config/business";
import { track } from "@/lib/analytics";
import { cx } from "@/lib/format";
import { Logo } from "./Logo";
import { BookNowLink } from "./BookNowLink";

export const NAV = [
  { to: "/", label: "Home" },
  { to: "/fleet", label: "Our Fleet" },
  { to: "/locations", label: "Service Locations" },
  { to: "/about", label: "About Us" },
  { to: "/contact", label: "Contact Us" },
  { to: "/track", label: "Track Booking" },
] as const;

export function Header() {
  const { hasPhone, settings } = useSettings();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);

  const link = ({ isActive }: { isActive: boolean }) =>
    cx("rounded-lg px-3 py-2 text-[15px] font-semibold transition-colors", isActive ? "text-blue" : "text-navy hover:bg-navy/5");

  return (
    <header className={cx("sticky top-0 z-50 border-b bg-white/95 backdrop-blur-sm transition-shadow", scrolled ? "border-line shadow-card" : "border-transparent")}>
      <div className="container-page flex h-[4.25rem] items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === "/"} className={link}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {hasPhone && (
            <a href={telHref(settings.contact.phone)} onClick={() => track("contact_cta_clicked", { source: "header" })} className="btn btn-outline hidden xl:inline-flex" aria-label={`Call us at ${displayPhone(settings.contact.phone)}`}>
              <Phone aria-hidden="true" className="size-4" /> {displayPhone(settings.contact.phone)}
            </a>
          )}
          <BookNowLink className="btn btn-primary hidden sm:inline-flex">Book Now</BookNowLink>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-xl text-navy hover:bg-navy/5 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X aria-hidden="true" className="size-6" /> : <Menu aria-hidden="true" className="size-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-line bg-white lg:hidden">
          <nav aria-label="Mobile" className="container-page flex flex-col gap-1 py-3">
            {/* The mobile menu has room for the driver link; the desktop bar does not. */}
            {[...NAV, { to: "/attach-your-vehicle", label: "Attach Your Vehicle" }].map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === "/"} className={({ isActive }) => cx("flex min-h-12 items-center rounded-xl px-3 text-base font-semibold", isActive ? "bg-blue-tint text-blue" : "text-navy hover:bg-navy/5")}>
                {n.label}
              </NavLink>
            ))}
            <div className="mt-2 grid gap-2">
              <BookNowLink className="btn btn-primary btn-lg w-full" onNavigate={() => setOpen(false)}>
                Book Now
              </BookNowLink>
              {hasPhone && (
                <a href={telHref(settings.contact.phone)} className="btn btn-outline btn-lg w-full">
                  <Phone aria-hidden="true" className="size-4" /> Call {displayPhone(settings.contact.phone)}
                </a>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
