import { Link } from "react-router";
import { Compass } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { useSeo } from "@/lib/seo";

export default function NotFound() {
  const { brandName, siteUrl } = useSettings();
  useSeo({ title: `Page not found | ${brandName}`, description: "The page you are looking for could not be found.", path: "/404", noindex: true }, siteUrl);
  return (
    <section className="section">
      <div className="container-page max-w-xl text-center">
        <span className="mx-auto grid size-20 place-items-center rounded-3xl bg-blue-tint text-blue">
          <Compass aria-hidden="true" className="size-10" />
        </span>
        <p className="mt-6 font-display text-sm font-bold uppercase tracking-widest text-blue">Error 404</p>
        <h1 className="mt-2 text-4xl font-extrabold">This road doesn’t lead anywhere</h1>
        <p className="mt-3 text-muted">The page you’re looking for doesn’t exist or may have moved. Let’s get you back on track.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/" className="btn btn-dark btn-lg">
            Back to Home
          </Link>
          <Link to="/book" className="btn btn-primary btn-lg">
            Book Your Ride
          </Link>
        </div>
      </div>
    </section>
  );
}
