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

/** Runs the action and returns the text of the WhatsApp message it opened (without contacting WhatsApp). */
async function sentMessage(page: Page, action: () => Promise<void>): Promise<string> {
  await page.context().route("https://wa.me/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>WhatsApp</title>" }));
  const popup = page.context().waitForEvent("page");
  await action();
  const tab = await popup;
  await tab.waitForURL(/wa\.me/);
  const url = new URL(tab.url());
  await tab.close();
  expect(url.pathname).toBe("/910000000000");
  return url.searchParams.get("text") ?? "";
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

  test("valid form → review step → WhatsApp opens with the details filled in", async ({ page }) => {
    await page.goto("/book");
    await fillValidForm(page);
    await page.getByRole("button", { name: /Request My Booking/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Madurai");
    await expect(dialog).toContainText("Chennai International Airport");
    await expect(dialog).toContainText("Innova Crysta");
    await expect(dialog).toContainText("not a confirmed reservation");

    const message = await sentMessage(page, () => dialog.getByRole("button", { name: "Send on WhatsApp" }).click());
    for (const part of ["Name: Ravi Kumar S.", "Mobile: +919876543210", "Pickup City: Madurai", "Drop Location: Chennai International Airport", "Preferred Vehicle: Innova Crysta"]) {
      expect(message).toContain(part);
    }
    // Nothing is received until the visitor presses Send in WhatsApp.
    await expect(dialog).toContainText("press Send in WhatsApp");
    await expect(dialog).not.toContainText(/booking confirmed|has been received/i);
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(page.getByPlaceholder("Enter your full name")).toHaveValue("Ravi Kumar S.");
  });

  test("Edit Details returns to the form without losing data", async ({ page }) => {
    await page.goto("/book");
    await fillValidForm(page, "Coimbatore");
    await page.getByRole("button", { name: /Request My Booking/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Edit Details/ }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("combobox", { name: /Pickup Location/ })).toHaveValue("Coimbatore");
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

test.describe("other forms also go to WhatsApp", () => {
  test("vehicle application", async ({ page }) => {
    await page.goto("/attach-your-vehicle");
    const form = page.getByRole("form", { name: "Attach your vehicle" });
    await form.getByLabel("Name").fill("Murugan P");
    await form.getByLabel("E-mail Address").fill("murugan@example.test");
    await form.getByLabel("Phone").fill("9876543210");
    await form.getByLabel("Years of Experience").fill("8");
    await form.getByRole("textbox", { name: "License Number" }).fill("TN58 20150012345");
    await form.getByLabel("Type of Vehicle").selectOption("volvo-bus");
    await form.getByRole("checkbox").check();
    const message = await sentMessage(page, () => form.getByRole("button", { name: "Send on WhatsApp" }).click());
    for (const part of ["attach my vehicle", "Name: Murugan P", "E-mail: murugan@example.test", "License Number: TN58 20150012345", "Type of Vehicle: Volvo Bus"]) {
      expect(message).toContain(part);
    }
    await expect(page.getByRole("status")).toContainText("press Send in WhatsApp");
  });

  test("contact message", async ({ page }) => {
    await page.goto("/contact");
    await page.getByLabel("Full Name").fill("Anita");
    await page.getByLabel("Mobile Number").fill("9876543210");
    await page.getByLabel("Message").fill("Do you travel to Ooty?");
    const message = await sentMessage(page, () => page.getByRole("button", { name: "Send on WhatsApp" }).click());
    expect(message).toContain("Name: Anita");
    expect(message).toContain("Do you travel to Ooty?");
  });
});

test.describe("home hero", () => {
  test("changes the photo by itself, with no play or pause button", async ({ page }) => {
    await page.goto("/");
    for (const name of VEHICLES.slice(1, 3)) await expect(page.getByRole("img", { name, exact: true })).toBeVisible({ timeout: 6000 });
    await expect(page.getByRole("button", { name: /slideshow/i })).toHaveCount(0);
  });

  test("shows a photo of each of the six vehicles", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); // holds each photo still while it is checked
    await page.goto("/");
    const fleet = page.getByRole("list", { name: "Our vehicles" });
    for (const name of VEHICLES) {
      await fleet.getByRole("button", { name: `Show ${name}` }).click();
      const photo = page.getByRole("img", { name, exact: true });
      await expect(photo).toBeVisible();
      await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: `${name} photo` }).toBeGreaterThan(0);
    }
  });

  test("keeps the vehicle descriptions off the home page", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("h1");
    await expect(page.getByRole("button", { name: /Book This Vehicle/ })).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("Family gatherings, corporate journeys");
  });
});

test.describe("honest contact UI", () => {
  test("WhatsApp links use the configured number and no phone number is invented", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("h1");
    await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Chat with us on WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/910000000000\?/);
  });

  test("no invented ratings, prices or counts", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector("h1");
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(/₹\s?\d|Rs\.?\s?\d|★|\d+\+?\s*(happy|satisfied)\s*customers|years of experience/i);
  });
});
