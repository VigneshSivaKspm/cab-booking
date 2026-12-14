import { ReactNode } from "react";
import { Breadcrumbs } from "./Breadcrumbs";

/** Standard inner-page banner with breadcrumb, H1 and intro. */
export function PageHeader({ title, intro, crumbs, children }: { title: string; intro?: string; crumbs: { name: string; path: string }[]; children?: ReactNode }) {
  return (
    <div className="on-dark relative isolate overflow-hidden bg-navy">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_24rem_at_85%_-20%,color-mix(in_oklab,var(--brand-blue)_55%,transparent),transparent)]" />
      <div className="container-page py-10 sm:py-14">
        <Breadcrumbs items={crumbs} />
        <h1 className="mt-4 max-w-3xl text-3xl font-extrabold text-white sm:text-4xl lg:text-5xl">{title}</h1>
        {intro && <p className="mt-3 max-w-2xl text-base text-white/75 sm:text-lg">{intro}</p>}
        {children}
      </div>
    </div>
  );
}
