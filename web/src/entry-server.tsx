/**
 * Build-time renderer used by scripts/prerender.mjs. It is never shipped to the
 * browser: main.tsx replaces the static HTML with the live app on load.
 */
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router";
import App, { preloadRoute } from "./App";
import { env } from "./config/env";
import { HeadData, SeoCollector } from "./lib/seo";

export const siteUrl = env.siteUrl;

export async function render(url: string): Promise<{ html: string; head: HeadData }> {
  await preloadRoute(url);
  let head: HeadData | undefined;
  const html = renderToString(
    <SeoCollector.Provider value={(h) => (head = h)}>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </SeoCollector.Provider>,
  );
  if (!head) throw new Error(`${url} did not call useSeo`);
  return { html, head };
}
