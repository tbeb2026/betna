import { expect, test } from "@playwright/test";

test("guests get discovery navigation without staff portal links", async ({ page }) => {
  await page.goto("/en");
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("navigation").getByRole("link", { name: "Explore verified places" })).toHaveAttribute("href", "/en/search");
  await expect(page.getByRole("link", { name: "Admin portal" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Verifier portal" })).toHaveCount(0);
});

test("WhatsApp requests a code before showing code entry and supports changing number", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/sign-in");
  await expect(page.getByLabel("Email address", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Verification code", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Sign in with WhatsApp code" }).click();
  await expect(page.getByLabel("Email address", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Verification code", { exact: true })).toHaveCount(0);
  await page.getByLabel("Phone or WhatsApp number").fill("+254700000099");
  await page.getByRole("button", { name: "Send code", exact: true }).click();
  await expect(page.getByLabel("Verification code", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Phone or WhatsApp number")).toHaveCount(0);
  await page.getByRole("button", { name: "Change number" }).click();
  await expect(page.getByLabel("Phone or WhatsApp number")).toBeVisible();
  await expect(page.getByLabel("Verification code", { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
test("password sign-in keeps the email and explains how to retry after invalid credentials", async ({ page }) => {
  await page.goto("/en/sign-in");
  await page.getByLabel("Email address", { exact: true }).fill("owner@example.com");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.locator("p.form-error")).toContainText("email or password");
  await expect(page.locator("p.form-error")).toContainText("try again");
  await expect(page.getByLabel("Email address", { exact: true })).toHaveValue("owner@example.com");
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("wrong-password");
});
