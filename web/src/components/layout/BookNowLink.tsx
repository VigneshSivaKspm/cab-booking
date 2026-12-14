import { ReactNode, MouseEvent } from "react";
import { Link, useLocation } from "react-router";

/** On the home page "Book Now" scrolls to the hero form; elsewhere it opens /book. */
export function BookNowLink({ className, children, onNavigate }: { className?: string; children: ReactNode; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  function onClick(e: MouseEvent) {
    onNavigate?.();
    if (pathname === "/") {
      const form = document.getElementById("booking-form");
      if (form) {
        e.preventDefault();
        form.scrollIntoView({ behavior: "smooth", block: "start" });
        window.setTimeout(() => form.querySelector<HTMLElement>("input")?.focus({ preventScroll: true }), 450);
      }
    }
  }
  return (
    <Link to="/book" onClick={onClick} className={className}>
      {children}
    </Link>
  );
}
