import { test as base } from "@playwright/test";

/**
 * Public pages ship prerendered HTML that React then replaces. Wait for that
 * swap after every navigation so tests interact with the live page.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      await page.waitForFunction(() => {
        const root = document.getElementById("root");
        return !!root && root.childElementCount > 0 && Object.keys(root).some((k) => k.startsWith("__reactContainer")) && !root.querySelector("form[inert]");
      });
      return response;
    };
    await use(page);
  },
});

export { expect, type Page } from "@playwright/test";
