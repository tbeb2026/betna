import { expect, type Page } from "@playwright/test";

export async function chooseAppOption(
  page: Page,
  label: string,
  option: string,
) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

export async function expectAppOption(
  page: Page,
  label: string,
  option: string,
) {
  await expect(
    page.getByRole("combobox", { name: label, exact: true }),
  ).toContainText(option);
}
