import { expect, test } from "./fixtures";

const WIDTHS = [320, 360, 390, 430, 768, 1280, 1920, 2560];
const PAGES = ["/", "/book", "/fleet", "/locations", "/about", "/contact", "/faq", "/attach-your-vehicle", "/track", "/privacy-policy", "/does-not-exist"];

for (const width of WIDTHS) {
  test.describe(`viewport ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });
    for (const path of PAGES) {
      test(`${path} has no horizontal overflow`, async ({ page }) => {
        await page.goto(path);
        await page.waitForSelector("h1");
        await page.waitForTimeout(300);
        const { scroll, client } = await page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
        }));
        expect(scroll, `scrollWidth ${scroll} > clientWidth ${client}`).toBeLessThanOrEqual(client);
      });
    }
  });
}

test.describe("mobile chrome", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test("sticky Book button is visible on mobile and the hamburger menu works", async ({ page }) => {
    await page.goto("/fleet");
    await expect(page.getByRole("link", { name: /Book Your Ride/ }).last()).toBeVisible();
    const menu = page.getByRole("button", { name: /menu/i });
    await menu.click();
    await expect(page.getByRole("link", { name: "Track Booking" }).first()).toBeVisible();
    await page.keyboard.press("Escape");
  });
});

test("sticky mobile Book button is hidden on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/fleet");
  await page.waitForSelector("h1");
  const bar = page.locator("div.fixed.bottom-0", { has: page.getByRole("link", { name: /Book Your Ride/ }) });
  await expect(bar).toBeHidden();
});
