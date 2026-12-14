import { Fragment, ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DEFAULT_LEGAL, LEGAL_PAGES } from "@/content/legal";
import { useSettings } from "@/hooks/useSettings";
import { breadcrumbLd, useSeo } from "@/lib/seo";

/** Renders the tiny Markdown subset used by legal content: ## headings, - bullets, 1. lists, paragraphs. No raw HTML is ever injected. */
function renderContent(text: string): ReactNode {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n{2,}|\n(?=## )/);
  const out: ReactNode[] = [];
  blocks.forEach((raw, i) => {
    const lines = raw.split("\n").filter((l) => l.trim() !== "");
    if (!lines.length) return;
    let buf: string[] = [];
    let kind: "ul" | "ol" | "p" | null = null;
    const flush = (key: string) => {
      if (!buf.length || !kind) return;
      if (kind === "p") out.push(<p key={key}>{buf.join(" ")}</p>);
      if (kind === "ul")
        out.push(
          <ul key={key} className="list-disc space-y-1.5 pl-6">
            {buf.map((b, j) => (
              <li key={j}>{b}</li>
            ))}
          </ul>,
        );
      if (kind === "ol")
        out.push(
          <ol key={key} className="list-decimal space-y-1.5 pl-6">
            {buf.map((b, j) => (
              <li key={j}>{b}</li>
            ))}
          </ol>,
        );
      buf = [];
      kind = null;
    };
    lines.forEach((line, j) => {
      const key = `${i}-${j}`;
      if (line.startsWith("## ")) {
        flush(`${key}-f`);
        out.push(
          <h2 key={key} className="pt-4 text-xl font-extrabold">
            {line.slice(3)}
          </h2>,
        );
        return;
      }
      const next: "ul" | "ol" | "p" = /^[-*] /.test(line) ? "ul" : /^\d+[.)] /.test(line) ? "ol" : "p";
      if (kind !== next) flush(`${key}-f`);
      kind = next;
      buf.push(line.replace(/^([-*]|\d+[.)]) /, ""));
    });
    flush(`${i}-end`);
  });
  return <Fragment>{out}</Fragment>;
}

export default function Legal() {
  const { pathname } = useLocation();
  const { settings, brandName, siteUrl } = useSettings();
  const meta = LEGAL_PAGES.find((p) => p.path === pathname) ?? LEGAL_PAGES[0]!;
  const custom = settings.legal[meta.key];
  const approved = custom.approved && custom.content.trim().length > 0;
  const content = custom.content.trim() ? custom.content : DEFAULT_LEGAL[meta.key];

  useSeo(
    {
      title: `${meta.title} | ${brandName}`,
      description: meta.description,
      path: meta.path,
      // unapproved drafts must not be indexed
      noindex: !approved,
      jsonLd: breadcrumbLd([{ name: "Home", path: "/" }, { name: meta.title, path: meta.path }], siteUrl),
    },
    siteUrl,
  );

  return (
    <>
      <PageHeader title={meta.title} intro={meta.description} crumbs={[{ name: meta.title, path: meta.path }]} />
      <section className="section">
        <div className="container-page max-w-3xl">
          {!approved && (
            <div role="note" className="mb-8 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              <p>
                <strong>Draft — pending business-owner review.</strong> This page has not yet been approved and may be incomplete. Items in [square brackets] are still to be provided.
              </p>
            </div>
          )}
          <article className="space-y-4 text-[16.5px] leading-relaxed text-ink">{renderContent(content)}</article>
          <nav aria-label="Other policies" className="mt-12 border-t border-line pt-6">
            <p className="text-sm font-bold text-navy">Related policies</p>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {LEGAL_PAGES.filter((p) => p.key !== meta.key).map((p) => (
                <li key={p.key}>
                  <Link to={p.path} className="font-semibold text-blue underline underline-offset-2">
                    {p.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>
    </>
  );
}
