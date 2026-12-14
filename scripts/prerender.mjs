#!/usr/bin/env node
/**
 * Post-build step: makes the public marketing pages crawlable without JavaScript.
 * Pages are rendered with react-dom/server, so no browser is needed on the build
 * machine (Vercel, CI and Firebase deploys all run the same way).
 *
 *  1. Renders each PUBLIC route with the server bundle in web/dist-ssr.
 *  2. Writes the HTML to dist/<route>/index.html (hosting serves real files
 *     before applying the SPA rewrite).
 *  3. Keeps the untouched SPA shell as dist/app-shell.html — hosting rewrites every
 *     other route (track, admin, 404…) to it, so private pages never show prerendered
 *     home content.
 *  4. Generates robots.txt and sitemap.xml.
 *
 * No backend is read while rendering, so output contains only built-in default
 * content (no business data is baked in; the client loads live settings afterwards).
 *
 * SITE_URL (or VITE_SITE_URL) must be the final public origin for the sitemap and
 * canonical URLs, e.g. https://www.yourdomain.in. Without it they are left out.
 */
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.env.NODE_ENV = "production";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "web", "dist");
const serverEntry = path.join(root, "web", "dist-ssr", "entry-server.js");

/** Public, indexable routes. Legal pages stay noindex until the owner approves them. */
const ROUTES = [
  { path: "/", source: null, priority: "1.0" },
  { path: "/book", source: "src/pages/Book.tsx", priority: "0.9" },
  { path: "/fleet", source: "src/pages/Fleet.tsx", priority: "0.8" },
  { path: "/locations", source: "src/pages/Locations.tsx", priority: "0.8" },
  { path: "/about", source: "src/pages/About.tsx", priority: "0.5" },
  { path: "/contact", source: "src/pages/Contact.tsx", priority: "0.6" },
  { path: "/faq", source: "src/pages/Faq.tsx", priority: "0.6" },
  { path: "/attach-your-vehicle", source: "src/pages/AttachVehicle.tsx", priority: "0.5" },
];

async function exists(p) {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}

const escapeHtml = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const indexHtml = path.join(dist, "index.html");
const shell = path.join(dist, "app-shell.html");
if (!(await exists(indexHtml)) || !(await exists(serverEntry))) {
  console.error("Build output missing — run `npm run build`, which creates web/dist and web/dist-ssr.");
  process.exit(1);
}
// Always start from the pristine SPA shell, even on repeated runs.
if (!(await exists(shell))) await copyFile(indexHtml, shell);
const template = await readFile(shell, "utf8");

const server = await import(pathToFileURL(serverEntry).href);
const siteUrl = (server.siteUrl || process.env.SITE_URL || "").replace(/\/$/, "");

/** Preload the route's lazy chunk (and its imports) so the live page takes over sooner. */
const manifestFile = path.join(dist, ".vite", "manifest.json");
const manifest = (await exists(manifestFile)) ? JSON.parse(await readFile(manifestFile, "utf8")) : {};
function preloadLinks(source) {
  const files = new Set();
  const visit = (key) => {
    const chunk = manifest[key];
    if (!chunk || files.has(chunk.file)) return;
    files.add(chunk.file);
    chunk.imports?.forEach(visit);
  };
  if (source) visit(source);
  return [...files]
    .filter((file) => !template.includes(`/${file}"`))
    .map((file) => `<link rel="modulepreload" crossorigin href="/${file}">`)
    .join("");
}

function headTags({ canonical, metas, jsonLd }) {
  // Canonical, og:url, og:image and JSON-LD need absolute URLs: without a site URL
  // they are omitted here and added by the client at runtime.
  const needsSiteUrl = new Set(["og:url", "og:image", "twitter:image"]);
  return [
    ...metas
      .filter((m) => siteUrl || !needsSiteUrl.has(m.key))
      .map((m) => `<meta ${m.attr}="${m.key}" content="${escapeHtml(m.content)}">`),
    siteUrl ? `<link rel="canonical" href="${escapeHtml(canonical)}">` : "",
    siteUrl && jsonLd ? `<script type="application/ld+json" data-seo="jsonld">${jsonLd.replaceAll("<", "\\u003c")}</script>` : "",
  ].join("");
}

let failed = false;
for (const r of ROUTES) {
  try {
    const { html: rendered, head } = await server.render(r.path);
    if (rendered.includes("<!--$!-->")) throw new Error("rendered a loading fallback instead of the page");
    const body = rendered
      // Entrance animations start invisible until JavaScript runs: never bake that state into static HTML.
      .replace(/ style="opacity:0(?:\.001)?(?:;[^"]*)?"/g, "")
      // Closed dialogs are client-only UI.
      .replace(/<dialog[\s\S]*?<\/dialog>/g, "")
      // Static forms must not accept input that React would discard on load; the live render replaces them.
      .replace(/<form /g, '<form inert="" ');
    if (!body.includes("<h1")) throw new Error("no <h1> in the rendered page");

    const html = template
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(head.title)}</title>`)
      .replace(/<meta\s+name="description"[\s\S]*?\/?>/, "")
      .replace("</head>", () => `${headTags(head)}${preloadLinks(r.source)}</head>`)
      .replace('<div id="root"></div>', () => `<div id="root" data-prerendered="true">${body}</div>`);
    if (!html.includes("data-prerendered")) throw new Error('index.html has no empty <div id="root"></div>');

    const outDir = r.path === "/" ? dist : path.join(dist, r.path);
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "index.html"), html);
    console.log(`prerendered ${r.path} (${(html.length / 1024).toFixed(1)} kB)`);
  } catch (err) {
    failed = true;
    console.error(`FAILED ${r.path}:`, err);
  }
}

// ---- robots.txt & sitemap.xml ----
const robots = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /admin",
  "Disallow: /track",
  "Disallow: /booking-success",
  siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml` : "# Set SITE_URL at build time to publish the sitemap location.",
  "",
].join("\n");
await writeFile(path.join(dist, "robots.txt"), robots);

if (siteUrl) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = ROUTES.map(
    (r) => `  <url><loc>${siteUrl}${r.path}</loc><lastmod>${today}</lastmod><priority>${r.priority}</priority></url>`,
  ).join("\n");
  await writeFile(
    path.join(dist, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
  console.log(`sitemap.xml written for ${siteUrl}`);
} else {
  console.warn("SITE_URL / VITE_SITE_URL not set — sitemap.xml and canonical tags skipped. Set it before going live.");
}

if (failed) process.exit(1);
