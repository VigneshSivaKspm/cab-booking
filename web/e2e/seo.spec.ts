import { expect, test } from "./fixtures";

const INDEXABLE = ["/", "/book", "/fleet", "/locations", "/about", "/contact", "/faq", "/attach-your-vehicle"];
const PRIVATE = ["/track", "/booking-success", "/admin/login"];

for (const path of INDEXABLE) {
  test(`SEO basics on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForSelector("h1");
    const title = await page.title();
    expect(title.length).toBeGreaterThan(15);
    expect(title.length).toBeLessThanOrEqual(75);
    const desc = await page.locator('meta[name="description"]').getAttribute("content");
    expect(desc?.length ?? 0).toBeGreaterThan(50);
    expect(desc!.length).toBeLessThanOrEqual(175);
    expect(await page.locator("h1").count()).toBe(1);
    expect(await page.locator('meta[name="robots"]').getAttribute("content")).toMatch(/^index/);
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toContain(path === "/" ? "" : path);
    expect(await page.locator('meta[property="og:title"]').getAttribute("content")).toBe(title);
    for (const img of await page.locator("img").all()) {
      expect(await img.getAttribute("alt"), "every <img> needs alt text").not.toBeNull();
    }
    for (const ld of await page.locator('script[type="application/ld+json"]').allTextContents()) {
      expect(() => JSON.parse(ld)).not.toThrow();
    }
  });
}

for (const path of PRIVATE) {
  test(`private page ${path} is noindex`, async ({ page }) => {
    await page.goto(path);
    await page.waitForSelector("h1, h2, form");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
}

test("prerendered HTML contains real content without running JavaScript", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/fleet");
  await expect(page.locator("h1")).toContainText("Our Fleet");
  await expect(page.getByText("Force Urbania").first()).toBeAttached();
  expect(await page.title()).toContain("Fleet");
  await ctx.close();
});

test("robots.txt blocks private areas", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  expect(body).toContain("Disallow: /admin");
  expect(body).toContain("Disallow: /track");
});

test("home page structured data makes no unverified claims", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("h1");
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const all = blocks.join(" ");
  expect(all).not.toMatch(/aggregateRating|ratingValue|telephone|review/i);
});

test("prerendered pages load cleanly: no console errors and no build-time localhost links", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("requestfailed", (r) => errors.push(`request failed: ${r.url()}`));
  for (const path of INDEXABLE) {
    const html = await (await request.get(path)).text();
    expect(html, path).not.toMatch(/https?:\/\/(127\.0\.0\.1|localhost)/);
    await page.goto(path);
    await page.waitForSelector("h1");
    await page.waitForTimeout(300);
  }
  expect(errors).toEqual([]);
});
