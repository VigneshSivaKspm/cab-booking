import { createContext, useContext, useEffect } from "react";
import { env } from "@/config/env";

export interface SeoInput {
  title: string;
  description: string;
  /** Path beginning with "/", used for the canonical URL */
  path: string;
  noindex?: boolean;
  ogImage?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

export interface HeadData {
  title: string;
  canonical: string;
  metas: { attr: "name" | "property"; key: string; content: string }[];
  /** Serialised JSON-LD, or "" when the page has none */
  jsonLd: string;
}

/** Set only by the build-time renderer (entry-server.tsx), where effects do not run. */
export const SeoCollector = createContext<((head: HeadData) => void) | null>(null);

export function absoluteUrl(path: string, siteUrl = env.siteUrl): string {
  const origin = siteUrl || (typeof window !== "undefined" ? window.location.origin : "");
  return `${origin}${path === "/" ? "" : path}` || "/";
}

function buildHead({ title, description, path, noindex, ogImage, jsonLd }: SeoInput, siteUrl?: string): HeadData {
  const url = absoluteUrl(path, siteUrl);
  const image = ogImage || absoluteUrl("/og-default.png", siteUrl);
  return {
    title,
    canonical: url,
    jsonLd: jsonLd ? JSON.stringify(jsonLd) : "",
    metas: [
      { attr: "name", key: "description", content: description },
      { attr: "name", key: "robots", content: noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large" },
      { attr: "property", key: "og:type", content: "website" },
      { attr: "property", key: "og:locale", content: "en_IN" },
      { attr: "property", key: "og:title", content: title },
      { attr: "property", key: "og:description", content: description },
      { attr: "property", key: "og:url", content: url },
      { attr: "property", key: "og:image", content: image },
      { attr: "name", key: "twitter:card", content: "summary_large_image" },
      { attr: "name", key: "twitter:title", content: title },
      { attr: "name", key: "twitter:description", content: description },
      { attr: "name", key: "twitter:image", content: image },
    ],
  };
}

function applyHead({ title, canonical, metas, jsonLd }: HeadData) {
  document.title = title;
  for (const { attr, key, content } of metas) {
    let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute("content", content);
  }

  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = canonical;

  document.head.querySelectorAll('script[data-seo="jsonld"]').forEach((n) => n.remove());
  if (jsonLd) {
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.dataset.seo = "jsonld";
    s.textContent = jsonLd;
    document.head.appendChild(s);
  }
}

/** Keeps <title>, meta tags, canonical and JSON-LD in sync with the current route. */
export function useSeo(input: SeoInput, siteUrl?: string) {
  const collect = useContext(SeoCollector);
  const head = buildHead(input, siteUrl);
  collect?.(head);
  const key = JSON.stringify(head);
  useEffect(() => applyHead(JSON.parse(key) as HeadData), [key]);
}

export function breadcrumbLd(items: { name: string; path: string }[], siteUrl?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path, siteUrl),
    })),
  };
}
