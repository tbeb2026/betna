import { expect, test } from "@playwright/test";
import { chooseAppOption } from "./select-helpers";

test("shows account-free inquiry and prefilled contact actions on a public property", async ({ page }) => {
  await page.route("**/public/inquiries", async (route) =>
    route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ inquiry: { reference: "inquiry-e2e" }, reviewExpectation: "Reference inquiry-e2e" }),
    }),
  );
  await page.goto("/en/property/verified-kilimani-home");

  await expect(page.getByRole("heading", { name: "Ask about this place" })).toBeVisible();
  await expect(page.getByLabel("Name")).toBeVisible();
  await expect(page.getByTestId("contact-betna-whatsapp")).toHaveAttribute("href", /wa\.me/);
  await expect(page.getByTestId("contact-betna-whatsapp")).toHaveAttribute("href", /text=/);

  await page.getByLabel("Name").fill("Amina Guest");
  await page.getByLabel("Email").fill("amina@example.com");
  await page.getByLabel("Phone or WhatsApp").fill("+254711111111");
  await page.getByLabel("Message").fill("Can I visit this weekend?");
  await page.getByRole("button", { name: "Send inquiry" }).click();
  await expect(page.getByRole("status")).toContainText(/business hours|Reference/i);
  await expect(page.getByRole("status")).not.toContainText(/Cannot read|reset|failed/i);
  await expect(page.getByLabel("Name")).toHaveValue("");
});

test("rental mode switches the displayed offering and inquiry payload together", async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await page.route("**/public/inquiries", async (route) => {
    submitted = route.request().postDataJSON();
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ inquiry: { reference: "BTNA-mode-test" } }) });
  });
  await page.goto("/en/property/verified-kilimani-home");
  await page.getByLabel("Name").fill("Amina Guest");
  await page.getByLabel("Email", { exact: true }).fill("amina@example.test");
  await page.getByLabel("Phone or WhatsApp", { exact: true }).fill("+254711111111");
  await page.getByLabel("Message", { exact: true }).fill("I would like to visit.");
  await chooseAppOption(page, "Rental mode", "Long term");
  await expect(page.getByRole("button", { name: "Long-term", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Guests", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Send inquiry", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("BTNA-mode-test");
  expect(submitted?.mode).toBe("LONG_TERM");
  if (process.env.BETNA_E2E_PUBLIC_FIXTURES === "1") expect(submitted?.offeringId).toBe("33333333-3333-4333-8333-333333333333");
  await expect(page.getByLabel("Name")).toHaveValue("");
});
