import { readFile } from "node:fs/promises";
import { expect, Page, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./global-setup";

async function pickDateTime(page: Page, scope = page.locator("body")) {
  await scope.getByLabel(/^Pickup date/i).click();
  await page.locator('[data-day]:not([disabled])').nth(5).click();
  await scope.getByLabel("Hour").selectOption({ index: 6 });
  await scope.getByLabel("Minute").selectOption({ index: 2 });
  await scope.getByLabel("AM or PM").selectOption({ index: 1 });
}

async function pickCity(page: Page, input: ReturnType<Page["getByRole"]>, city: string) {
  await input.click();
  await input.fill(city);
  await page.getByRole("listbox").getByRole("option", { name: city }).click();
}

test("customer books, owner processes it, and public content follows admin changes", async ({ browser }) => {
  const errors: string[] = [];
  const customer = await (await browser.newContext()).newPage();
  const admin = await (await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true })).newPage();
  for (const p of [customer, admin]) p.on("pageerror", (e) => errors.push(e.message));
  let reference = "";

  await test.step("customer submits a booking request", async () => {
    await customer.goto("/book");
    await customer.getByPlaceholder("Enter your full name").fill("Test Traveller");
    await customer.getByPlaceholder("Enter your mobile number").fill("9812345678");
    await pickCity(customer, customer.getByRole("combobox", { name: /Pickup Location/ }), "Madurai");
    await customer.getByPlaceholder("Enter your destination").fill("Rameswaram Temple");
    await pickDateTime(customer);
    await customer.getByRole("radio", { name: /Innova Crysta/ }).check({ force: true });
    await customer.getByRole("checkbox").check();
    // The server rejects forms completed faster than a person could (2 s anti-bot check).
    await customer.waitForTimeout(2_000);
    await customer.getByRole("button", { name: /Request My Booking/ }).click();
    await customer.getByRole("dialog").getByRole("button", { name: /Confirm & Submit/ }).click();
    await expect(customer.getByRole("heading", { name: "Your Booking Request Has Been Received!" })).toBeVisible({ timeout: 90_000 });
    reference = (await customer.locator("main").innerText()).match(/CAB-\d{8}-[A-Z0-9]{6}/)![0];
    await expect(customer.locator("main")).toContainText("Pending Confirmation");
    await expect(customer.locator("main")).not.toContainText("Booking Confirmed");
  });

  await test.step("customer opens secure tracking", async () => {
    await customer.locator("main").getByRole("link", { name: /Track Booking/ }).click();
    await expect(customer.getByRole("heading", { name: `Booking ${reference}` })).toBeVisible();
    await expect(customer.locator("main")).toContainText("Request Received");
  });

  await test.step("owner signs in", async () => {
    await admin.goto("/admin");
    await expect(admin).toHaveURL(/\/admin\/login/);
    await admin.getByLabel("Email address").fill(ADMIN_EMAIL);
    await admin.getByLabel("Password").fill(ADMIN_PASSWORD);
    await admin.getByRole("button", { name: "Sign in" }).click();
    await expect(admin.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(admin.locator("body")).toContainText(reference);
  });

  const drawer = admin.getByRole("dialog").filter({ hasText: "Customer & journey" });

  await test.step("owner reviews, quotes, confirms and completes", async () => {
    await admin.getByRole("link", { name: "Bookings" }).first().click();
    await admin.getByRole("button", { name: `Open booking ${reference}` }).click();
    await expect(drawer).toContainText("Test Traveller");
    await drawer.getByPlaceholder("Add an internal note").fill("SECRET-INTERNAL-NOTE");
    await drawer.getByRole("button", { name: "Add", exact: true }).click();
    await expect(drawer.getByRole("status")).toContainText("Note added");
    await expect(drawer.getByRole("button", { name: "Confirm booking" })).toHaveCount(0);
    await drawer.getByLabel("Amount (INR)").fill("18500");
    await drawer.getByRole("button", { name: "Provide quotation" }).click();
    await expect(drawer.getByRole("status")).toContainText("Quotation saved");
    await drawer.getByRole("button", { name: "Confirm booking" }).click();
    await expect(drawer.getByRole("status")).toContainText("Booking confirmed");
    await drawer.getByRole("button", { name: "Mark completed" }).click();
    await expect(drawer.getByRole("status")).toContainText("Marked as completed");
    await expect(drawer).toContainText("no further status changes");
    await expect(drawer).toContainText("Audit trail");
    await admin.keyboard.press("Escape");
  });

  await test.step("customer sees the outcome but never internal notes", async () => {
    await customer.reload();
    await customer.getByRole("button", { name: "View", exact: true }).click();
    await expect(customer.locator("main")).toContainText("Completed");
    await expect(customer.locator("main")).toContainText("18,500");
    await expect(customer.locator("body")).not.toContainText("SECRET-INTERNAL-NOTE");
  });

  await test.step("owner creates a manual booking and rejects it with a reason", async () => {
    await admin.getByRole("button", { name: "New booking" }).click();
    const form = admin.getByRole("dialog").filter({ hasText: "Create manual booking" });
    await form.getByLabel("Customer name").fill("Phone Caller");
    await form.getByLabel("Mobile number").fill("9898989898");
    await pickCity(admin, form.getByRole("combobox", { name: /Pickup location/ }), "Salem");
    await form.getByLabel("Drop location").fill("Yercaud");
    await pickDateTime(admin, form);
    await form.getByLabel("Vehicle").selectOption("swift-etios");
    await form.getByRole("button", { name: "Create booking" }).click();
    await expect(drawer).toContainText("Phone Caller");
    await drawer.getByRole("button", { name: /Reject/ }).click();
    const reason = admin.getByRole("dialog").filter({ hasText: "Reject this booking" });
    await reason.getByLabel("Reason").fill("No vehicle available on that date");
    await reason.getByRole("button", { name: "Reject booking" }).click();
    await expect(drawer.getByRole("status")).toContainText("Booking rejected");
    await admin.keyboard.press("Escape");
  });

  await test.step("CSV export contains the bookings", async () => {
    const [download] = await Promise.all([admin.waitForEvent("download"), admin.getByRole("button", { name: "Export CSV" }).click()]);
    const csv = await readFile((await download.path())!, "utf8");
    expect(csv).toContain(reference);
    expect(csv).toContain("Phone Caller");
  });

  await test.step("fleet changes reach the public site", async () => {
    await admin.getByRole("link", { name: "Fleet" }).first().click();
    await expect(admin.getByRole("heading", { name: "Fleet management" })).toBeVisible();
    await admin.getByLabel("Verified seating capacity").first().fill("17");
    await admin.getByRole("button", { name: "Save Force Urbania" }).click();
    await expect(admin.getByText("Saved. The public site will show these details.")).toBeVisible();
    await customer.goto("/fleet");
    await expect(customer.locator("#fleet")).toContainText("17");
  });

  await test.step("a vehicle attachment application reaches the owner", async () => {
    await customer.goto("/attach-your-vehicle");
    const form = customer.getByRole("form", { name: "Attach your vehicle" });
    await form.getByLabel("Name").fill("Driver Applicant");
    await form.getByLabel("E-mail Address").fill("driver@example.test");
    await form.getByLabel("Phone").fill("9876501234");
    await form.getByLabel("Years of Experience").fill("7");
    await form.getByLabel("License Number").fill("TN09 20150012345");
    await form.getByLabel("Type of Vehicle").selectOption("innova-crysta");
    await form.getByLabel("Year of Manufacturing").selectOption({ index: 3 });
    await form.getByRole("checkbox").check();
    // Same 2 s anti-bot check as the booking form.
    await customer.waitForTimeout(2_000);
    await form.getByRole("button", { name: "Submit" }).click();
    await expect(customer.getByText("Your details have been received.")).toBeVisible();

    await admin.getByRole("link", { name: "Activity" }).first().click();
    await admin.getByRole("tab", { name: "Vehicle applications" }).click();
    const list = admin.getByRole("list", { name: "Vehicle applications" });
    await expect(list).toContainText("Driver Applicant");
    await expect(list).toContainText("TN09 20150012345");
  });

  await test.step("business settings reach the public site", async () => {
    await admin.getByRole("link", { name: "Business settings" }).first().click();
    const phone = admin.getByLabel(/Business mobile|Phone/i).first();
    await expect(admin.getByRole("button", { name: "Save business settings" }).first()).toBeEnabled();
    await phone.fill("+919800000000");
    await admin.getByRole("button", { name: "Save business settings" }).first().click();
    await expect(admin.getByRole("status").filter({ hasText: /saved/i }).first()).toBeVisible();
    await customer.goto("/contact");
    await expect(customer.locator('a[href="tel:+919800000000"]').first()).toBeAttached();
  });

  await test.step("remaining admin pages render", async () => {
    await admin.getByRole("link", { name: "Activity" }).first().click();
    await expect(admin.getByRole("heading", { name: "Activity" })).toBeVisible();
    await expect(admin.locator("main")).toContainText(reference);
    await admin.getByRole("link", { name: "Account security" }).first().click();
    await expect(admin.locator("main h1")).toBeVisible();
    await admin.getByRole("button", { name: "Sign out" }).first().click();
    await expect(admin).toHaveURL(/\/admin\/login/);
  });

  expect(errors, "uncaught page errors").toEqual([]);
});
