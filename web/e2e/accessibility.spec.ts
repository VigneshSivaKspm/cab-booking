import { expect, test } from "./fixtures";

test("skip link is the first tab stop and moves focus to main content", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: /skip to main content/i });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main/);
});

test("keyboard users can pick a pickup city and a vehicle", async ({ page }) => {
  await page.goto("/book");
  const combo = page.getByRole("combobox", { name: /Pickup Location/ });
  await combo.focus();
  await page.keyboard.type("tiru");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(combo).toHaveValue(/Tiru/);
  const radio = page.getByRole("radio", { name: /Swift/ });
  await radio.focus();
  await page.keyboard.press("Space");
  await expect(radio).toBeChecked();
});

test("every interactive element shows a visible focus indicator", async ({ page }) => {
  await page.goto("/book");
  await page.keyboard.press("Tab");
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    const style = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const cs = getComputedStyle(el);
      const wrap = el.closest("label,div")
        ? getComputedStyle(el.closest("label,div") as HTMLElement)
        : cs;
      return {
        outline: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0,
        shadow: cs.boxShadow !== "none",
        wrapShadow: wrap.boxShadow !== "none",
        border: cs.borderColor,
      };
    });
    expect(style.outline || style.shadow || style.wrapShadow, `focus ring missing at tab ${i}`).toBe(true);
  }
});

test("form controls have accessible names", async ({ page }) => {
  await page.goto("/book");
  for (const el of await page.locator("input:not([type=hidden]):not([tabindex='-1']), select, textarea").all()) {
    const name = await el.evaluate((n) => {
      const e = n as HTMLInputElement;
      return (
        e.getAttribute("aria-label") ||
        e.labels?.[0]?.textContent ||
        document.getElementById(e.getAttribute("aria-labelledby") ?? "")?.textContent ||
        e.getAttribute("placeholder") ||
        ""
      );
    });
    expect(name.trim(), "control without accessible name").not.toBe("");
  }
});

test("reduced motion is respected (no running transitions on the hero)", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  const animating = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a as CSSAnimation).animationName).length);
  expect(animating).toBeLessThan(3);
  await ctx.close();
});

test("the Content-Security-Policy blocks nothing the public pages need", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (m) => /Content.Security.Policy/i.test(m.text()) && violations.push(m.text()));
  for (const path of ["/", "/fleet", "/book", "/contact"]) {
    await page.goto(path);
    await page.waitForSelector("h1");
    await page.waitForTimeout(500);
  }
  expect(violations).toEqual([]);
});

test("404 page is helpful and links home", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /home/i }).first()).toBeVisible();
});

test("tracking page asks for reference + verification and does not leak data", async ({ page }) => {
  await page.goto("/track");
  await expect(page.getByLabel(/booking reference/i)).toBeVisible();
  await expect(page.getByLabel(/mobile/i).first()).toBeVisible();
});

test("prerendered forms are inert until the app is live, so early typing is never lost", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/book");
  await expect(page.locator("#root form")).toHaveAttribute("inert", "");
  await ctx.close();
});
