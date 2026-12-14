import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { ArrowRight } from "lucide-react";
import { BookNowLink } from "./BookNowLink";

/** Discreet mobile CTA. Hidden on the booking pages and whenever the booking form is on screen. */
export function StickyBookBar() {
  const { pathname } = useLocation();
  const [formVisible, setFormVisible] = useState(false);
  const hidden = ["/book", "/booking-success", "/track", "/attach-your-vehicle"].includes(pathname);

  useEffect(() => {
    setFormVisible(false);
    const form = document.getElementById("booking-form");
    if (!form || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([entry]) => setFormVisible(!!entry?.isIntersecting), { threshold: 0.05 });
    io.observe(form);
    return () => io.disconnect();
  }, [pathname]);

  // The home page opens on the booking form, so keep the bar out of its static HTML.
  if (hidden || formVisible || (typeof document === "undefined" && pathname === "/")) return null;
  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-sm md:hidden">
      <BookNowLink className="btn btn-primary w-full">
        Book Your Ride <ArrowRight aria-hidden="true" className="size-4" />
      </BookNowLink>
    </div>
  );
}
