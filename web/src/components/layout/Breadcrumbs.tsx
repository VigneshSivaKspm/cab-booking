import { Link } from "react-router";
import { ChevronRight } from "lucide-react";

export function Breadcrumbs({ items }: { items: { name: string; path: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm">
      <ol className="flex flex-wrap items-center gap-1.5 text-white/70">
        <li>
          <Link to="/" className="hover:text-gold hover:underline">
            Home
          </Link>
        </li>
        {items.map((it, i) => (
          <li key={it.path} className="flex items-center gap-1.5">
            <ChevronRight aria-hidden="true" className="size-3.5" />
            {i === items.length - 1 ? (
              <span aria-current="page" className="font-semibold text-white">
                {it.name}
              </span>
            ) : (
              <Link to={it.path} className="hover:text-gold hover:underline">
                {it.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
