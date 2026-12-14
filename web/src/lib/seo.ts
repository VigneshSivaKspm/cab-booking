import { useEffect } from "react";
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

function setMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

export function absoluteUrl(path: string, siteUrl = env.siteUrl): string {
  const origin = siteUrl || (typeof window !== "undefined" ? window.location.origin : "");
  return `${origin}${path === "/" ? "" : path}` || "/";
}

/** Imperatively keeps <title>, meta tags, canonical and JSON-LD in sync with the current route. */
export function useSeo(input: SeoInput, siteUrl?: string) {
  const { title, description, path, noindex, ogImage, jsonLd } = input;
  const json = jsonLd ? JSON.stringify(jsonLd) : "";
  useEffect(() => {
    document.title = title;
    setMeta("name", "description", description);
    setMeta("name", "robots", noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large");
    const url = absoluteUrl(path, siteUrl);
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = url;
    setMeta("property", "og:type", "website");
    setMeta("property", "og:locale", "en_IN");
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", url);
    const image = ogImage || absoluteUrl("/og-default.png", siteUrl);
    setMeta("property", "og:image", image);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", image);

    document.head.querySelectorAll('script[data-seo="jsonld"]').forEach((n) => n.remove());
    if (json) {
      const s = document.createElement("script");
      s.type = "application/ld+json";
      s.dataset.seo = "jsonld";
      s.textContent = json;
      document.head.appendChild(s);
    }
  }, [title, description, path, noindex, ogImage, json, siteUrl]);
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
