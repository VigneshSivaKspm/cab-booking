#!/usr/bin/env node
/**
 * Post-build step: makes the public marketing pages crawlable without JavaScript.
 *
 *  1. Serves web/dist locally and renders each PUBLIC route in headless Chromium.
 *  2. Writes the rendered HTML to dist/<route>/index.html (Firebase Hosting serves
 *     real files before applying the SPA rewrite).
 *  3. Keeps the untouched SPA shell as dist/app-shell.html — hosting rewrites every
 *     other route (track, admin, 404…) to it, so private pages never show prerendered
 *     home content.
 *  4. Generates robots.txt, sitemap.xml and the default social-share image.
 *
 * Network access is blocked while rendering, so output contains only built-in default
 * content (no business data is baked in; the client loads live settings afterwards).
 *
 * SITE_URL (or VITE_SITE_URL) must be the final public origin for the sitemap and
 * canonical URLs, e.g. https://www.yourdomain.in. Without it the sitemap is skipped.
 */
import { createServer } from "node:http";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "web", "dist");
const siteUrl = (process.env.SITE_URL || process.env.VITE_SITE_URL || "").replace(/\/$/, "");

/** Public, indexable routes. Legal pages stay noindex until the owner approves them. */
const ROUTES = [
  { path: "/", priority: "1.0" },
  { path: "/book", priority: "0.9" },
  { path: "/fleet", priority: "0.8" },
  { path: "/locations", priority: "0.8" },
  { path: "/about", priority: "0.5" },
  { path: "/contact", priority: "0.6" },
  { path: "/faq", priority: "0.6" },
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
};

async function exists(p) {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}

const indexHtml = path.join(dist, "index.html");
const shell = path.join(dist, "app-shell.html");
if (!(await exists(indexHtml))) {
  console.error("web/dist/index.html not found — run `vite build` first.");
  process.exit(1);
}
// Always start from the pristine SPA shell, even on repeated runs.
if (await exists(shell)) await copyFile(shell, indexHtml);
else await copyFile(indexHtml, shell);

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  let file = path.join(dist, decodeURIComponent(url.pathname));
  if (!file.startsWith(dist)) {
    res.writeHead(403).end();
    return;
  }
  if (!(await exists(file))) file = shell; // SPA fallback
  const body = await readFile(file);
  res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream" }).end(body);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 } });
await context.route("**/*", (route) => (route.request().url().startsWith(origin) ? route.continue() : route.abort()));

let failed = false;
for (const r of ROUTES) {
  const page = await context.newPage();
  try {
    await page.goto(origin + r.path, { waitUntil: "load" });
    await page.waitForSelector("h1", { timeout: 15_000 });
    await page.waitForSelector('link[rel="canonical"]', { state: "attached", timeout: 15_000 });
    await page.waitForTimeout(600);
    // Drop transient, client-only UI so it is not baked into the static HTML.
    await page.evaluate(() => {
      document.querySelectorAll("[data-prerender-skip], dialog").forEach((n) => n.remove());
      document.querySelector("#root")?.setAttribute("data-prerendered", "true");
      // Static forms must not accept input that React would discard on load; the live render replaces them.
      document.querySelectorAll("#root form").forEach((f) => f.setAttribute("inert", ""));
    });
    let html = "<!doctype html>\n" + (await page.evaluate(() => document.documentElement.outerHTML));
    // Lazy-chunk preload links are injected with the temporary render origin: make them root-relative.
    html = html.replaceAll(origin + "/assets/", "/assets/");
    // Scroll-reveal animations start at opacity ~0 until in view: never bake that state into static HTML.
    html = html.replace(/ style="opacity: 0\.001;[^"]*"/g, "");
    // The render origin is a throw-away localhost port: swap in the real site URL,
    // or drop absolute-URL tags entirely (the client sets them at runtime).
    html = siteUrl
      ? html.replaceAll(origin, siteUrl)
      : html
          .replace(/<script[^>]*data-seo="jsonld"[^>]*>[\s\S]*?<\/script>/g, "")
          .replace(/<link rel="canonical"[^>]*>/g, "")
          .replace(/<meta (?:property|name)="(?:og:url|og:image|twitter:image)"[^>]*>/g, "");
    const outDir = r.path === "/" ? dist : path.join(dist, r.path);
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, "index.html"), html);
    console.log(`prerendered ${r.path} (${(html.length / 1024).toFixed(1)} kB)`);
  } catch (err) {
    failed = true;
    console.error(`FAILED ${r.path}:`, err.message);
  } finally {
    await page.close();
  }
}

// ---- Default social-share image (generic; replace with branded artwork when supplied) ----
const ogPage = await context.newPage();
await ogPage.setViewportSize({ width: 1200, height: 630 });
await ogPage.setContent(`<!doctype html><body style="margin:0;width:1200px;height:630px;background:#0B132B;color:#F8FAFC;
  font-family:system-ui,Segoe UI,Arial,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:0 90px;box-sizing:border-box">
  <div style="width:90px;height:8px;background:#F4B740;border-radius:4px;margin-bottom:36px"></div>
  <div style="font-size:72px;font-weight:800;line-height:1.1;max-width:900px">Every Journey.<br/>Exceptional Comfort.</div>
  <div style="font-size:32px;color:#cbd5e1;margin-top:28px">Cab &amp; group travel booking · 35 pickup cities across Tamil Nadu &amp; Puducherry</div>
</body>`);
await writeFile(path.join(dist, "og-default.png"), await ogPage.screenshot({ type: "png" }));
await ogPage.close();
await browser.close();
server.close();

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
    (r) =>
      `  <url><loc>${siteUrl}${r.path === "/" ? "/" : r.path}</loc><lastmod>${today}</lastmod><priority>${r.priority}</priority></url>`,
  ).join("\n");
  await writeFile(
    path.join(dist, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  );
  console.log(`sitemap.xml written for ${siteUrl}`);
} else {
  console.warn("SITE_URL not set — sitemap.xml skipped. Set it before deploying to production.");
}

if (failed) process.exit(1);
