import { Outlet, useLocation } from "react-router";
import * as m from "motion/react-m";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { StickyBookBar } from "./StickyBookBar";
import { WhatsAppFab } from "./WhatsAppFab";
import { ConsentBanner } from "./ConsentBanner";

export function Layout() {
  const { pathname } = useLocation();
  return (
    <>
      <a href="#main" className="sr-only z-[100] rounded-lg bg-white px-4 py-3 font-semibold text-navy shadow-lift focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to main content
      </a>
      <Header />
      <m.main key={pathname} id="main" tabIndex={-1} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }} className="outline-none">
        <Outlet />
      </m.main>
      <Footer />
      <StickyBookBar />
      <WhatsAppFab />
      <ConsentBanner />
    </>
  );
}
