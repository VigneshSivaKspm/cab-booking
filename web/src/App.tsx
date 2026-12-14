import { ComponentType, lazy, Suspense, useEffect } from "react";
import { domAnimation, LazyMotion } from "motion/react";
import { Navigate, Route, Routes } from "react-router";
import { Layout } from "@/components/layout/Layout";
import { SettingsProvider } from "@/hooks/useSettings";
import Home from "@/pages/Home";

/**
 * lazy() that can be resolved before the first render. Prerendered pages use this
 * so React swaps static HTML for the live page directly, with no skeleton flash.
 */
function preloadable(loader: () => Promise<{ default: ComponentType }>) {
  let Loaded: ComponentType | undefined;
  const Lazy = lazy(loader);
  const Page = () => (Loaded ? <Loaded /> : <Lazy />);
  Page.preload = async () => {
    Loaded = (await loader()).default;
  };
  return Page;
}

// Route-based code splitting: only the home page ships in the main bundle.
const Book = preloadable(() => import("@/pages/Book"));
const Fleet = preloadable(() => import("@/pages/Fleet"));
const Locations = preloadable(() => import("@/pages/Locations"));
const About = preloadable(() => import("@/pages/About"));
const Contact = preloadable(() => import("@/pages/Contact"));
const Faq = preloadable(() => import("@/pages/Faq"));
const AttachVehicle = preloadable(() => import("@/pages/AttachVehicle"));
const Legal = lazy(() => import("@/pages/Legal"));
const NotFound = lazy(() => import("@/pages/NotFound"));
const AdminApp = lazy(() => import("@/admin/AdminApp"));

const PRERENDERED_ROUTES: Record<string, { preload: () => Promise<void> }> = {
  "/book": Book,
  "/fleet": Fleet,
  "/locations": Locations,
  "/about": About,
  "/contact": Contact,
  "/faq": Faq,
  "/attach-your-vehicle": AttachVehicle,
};

export const preloadRoute = (path: string) => PRERENDERED_ROUTES[path.replace(/\/+$/, "")]?.preload() ?? Promise.resolve();

function PageFallback() {
  return (
    <div className="container-page py-16" role="status" aria-label="Loading page">
      <div className="skeleton h-10 w-2/3 max-w-md" />
      <div className="skeleton mt-4 h-5 w-full max-w-xl" />
      <div className="skeleton mt-10 h-64 w-full" />
    </div>
  );
}

export default function App() {
  // Only the very first render counts as "prerendered"; later navigations animate normally.
  useEffect(() => document.getElementById("root")?.removeAttribute("data-prerendered"), []);

  return (
    <LazyMotion features={domAnimation} strict>
    <SettingsProvider>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="book" element={<Book />} />
            <Route path="fleet" element={<Fleet />} />
            <Route path="locations" element={<Locations />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            {/* Old links: tracking and confirmation pages went away with the move to WhatsApp */}
            <Route path="track" element={<Navigate to="/contact" replace />} />
            <Route path="booking-success" element={<Navigate to="/book" replace />} />
            <Route path="faq" element={<Faq />} />
            <Route path="attach-your-vehicle" element={<AttachVehicle />} />
            <Route path="privacy-policy" element={<Legal />} />
            <Route path="terms-and-conditions" element={<Legal />} />
            <Route path="cancellation-policy" element={<Legal />} />
            <Route path="booking-quotation-policy" element={<Legal />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="admin/*" element={<AdminApp />} />
        </Routes>
      </Suspense>
    </SettingsProvider>
    </LazyMotion>
  );
}
