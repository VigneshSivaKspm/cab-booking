import { expect, Page, test } from "./fixtures";

const APPROVED_COUNT = 35;
const VEHICLES = ["Force Urbania", "Tempo Traveller A/C", "Innova Crysta", "Swift / Etios", "A/C Sleeper Bus", "Volvo Bus"];

async function fillValidForm(page: Page, city = "Madurai") {
  await page.getByPlaceholder("Enter your full name").fill("Ravi Kumar S.");
  await page.getByPlaceholder("Enter your mobile number").fill("9876543210");
  const combo = page.getByPlaceholder("Select your pickup city");
  await combo.click();
  await combo.fill(city);
  await page.getByRole("option", { name: city }).click();
  await page.getByPlaceholder("Enter your destination").fill("Chennai International Airport");
  await page.getByLabel("Pickup Date").click();
  await page.locator('[role="dialog"] [data-day]:not([disabled])').nth(4).click();
  await page.getByLabel("Hour").selectOption({ index: 5 });
  await page.getByLabel("Minute").selectOption({ index: 2 });
  await page.getByLabel("AM or PM").selectOption({ index: 1 });
  await page.getByRole("radio", { name: /Innova Crysta/ }).check({ force: true });
  await page.getByRole("checkbox").check();
}

test.describe("booking form", () => {
  test("offers exactly the 35 approved cities and no Other / Select All", async ({ page }) => {
    await page.goto("/book");
    await page.getByPlaceholder("Select your pickup city").click();
    await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(APPROVED_COUNT);
    await expect(page.getByRole("option", { name: /^other$/i })).toHaveCount(0);
    await expect(page.getByRole("option", { name: /select all/i })).toHaveCount(0);
  });

  test("a free-text city cannot be entered", async ({ page }) => {
    await page.goto("/book");
    const combo = page.getByPlaceholder("Select your pickup city");
    await combo.click();
    await combo.fill("Bengaluru");
    await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(0);
    await page.keyboard.press("Enter");
    await page.getByPlaceholder("Enter your full name").click();
    await expect(combo).not.toHaveValue("Bengaluru");
  });

  test("shows the six vehicle categories, none preselected", async ({ page }) => {
    await page.goto("/book");
    for (const name of VEHICLES) await expect(page.getByRole("radio", { name: new RegExp(name.replace(/[/.]/g, ".?")) })).toHaveCount(1);
    for (const r of await page.getByRole("radio").all()) await expect(r).not.toBeChecked();
  });

  test("empty submit shows accessible validation errors and keeps focus on the first problem", async ({ page }) => {
    await page.goto("/book");
    await page.getByRole("button", { name: /Request My Booking/ }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByPlaceholder("Enter your full name")).toBeFocused();
  });

  test("valid form → review step → backend failure keeps the values and shows a friendly message", async ({ page }) => {
    await page.goto("/book");
    await fillValidForm(page);
    await page.getByRole("button", { name: /Request My Booking/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Madurai");
    await expect(dialog).toContainText("Chennai International Airport");
    await expect(dialog).toContainText("Innova Crysta");
    await expect(dialog).toContainText("not a confirmed reservation");
    await expect(dialog).not.toContainText(/booking confirmed/i);
    await dialog.getByRole("button", { name: /Confirm & Submit/ }).click();
    // No backend is configured/reachable in this environment.
    await expect(page.getByRole("alert").filter({ hasText: /try again|connection|unable|not available|contact/i }).first()).toBeVisible();
    await expect(page.getByPlaceholder("Enter your full name")).toHaveValue("Ravi Kumar S.");
    await expect(page.getByPlaceholder("Enter your destination")).toHaveValue("Chennai International Airport");
    expect(await page.locator("body").innerText()).not.toMatch(/stack|TypeError|firestore|undefined/i);
  });

  test("Edit Details returns to the form without losing data", async ({ page }) => {
    await page.goto("/book");
    await fillValidForm(page, "Coimbatore");
    await page.getByRole("button", { name: /Request My Booking/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Edit Details/ }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("combobox", { name: /Pickup Location/ })).toHaveValue("Coimbatore");
  });

  test("unreachable network is reported as a connection problem", async ({ page, context }) => {
    await page.goto("/book");
    await fillValidForm(page);
    await context.setOffline(true);
    await page.getByRole("button", { name: /Request My Booking/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Confirm & Submit/ }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByPlaceholder("Enter your full name")).toHaveValue("Ravi Kumar S.");
  });
});

test.describe("entry points preselect values", () => {
  test("Book This Vehicle selects the matching category", async ({ page }) => {
    await page.goto("/fleet");
    await page.getByRole("button", { name: "Book This Vehicle: Volvo Bus" }).click();
    await expect(page.getByRole("radio", { name: /Volvo Bus/ })).toBeChecked();
  });

  test("a city shortcut preselects the pickup city", async ({ page }) => {
    await page.goto("/locations");
    await page.getByRole("button", { name: "Book a ride from Madurai" }).or(page.getByRole("link", { name: "Book a ride from Madurai" })).click();
    await expect(page.getByRole("combobox", { name: /Pickup Location/ })).toHaveValue("Madurai");
  });

  test("location search filters the directory", async ({ page }) => {
    await page.goto("/locations");
    await page.getByRole("searchbox").or(page.getByPlaceholder(/search/i)).first().fill("kodai");
    await expect(page.getByText("Kodaikanal").first()).toBeVisible();
    await expect(page.getByText("Chennai", { exact: true })).toHaveCount(0);
  });
});

test.describe("honest contact UI", () => {
  test("no phone or WhatsApp button appears while none is configured", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("h1");
    await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
    await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
  });

  test("no invented ratings, prices or counts", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("h1");
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(/₹\s?\d|Rs\.?\s?\d|★|\d+\+?\s*(happy|satisfied)\s*customers|years of experience/i);
  });
});
