import { expect, test, type BrowserContext } from "@playwright/test";
import { chooseAppOption } from "./select-helpers";

async function staffSession(context: BrowserContext, role = "ADMIN", mustChangePassword = false) {
  const payload = Buffer.from(JSON.stringify({ userId: "staff-e2e", roles: [role], mustChangePassword })).toString("base64url");
  await context.addCookies([{ name: "betna_session", value: `test.${payload}`, domain: "127.0.0.1", path: "/", httpOnly: true }]);
}

test("temporary password sends admins to password change before their portal", async ({ page, context }) => {
  await staffSession(context, "ADMIN", true);
  await page.goto("/en/admin");
  await expect(page).toHaveURL(/\/sign-in\/change-password$/);
  await page.getByLabel("Current password", { exact: true }).fill("Temporary-test-password-42");
  await page.getByLabel("New password", { exact: true }).fill("Replacement-test-password-43");
  await page.getByLabel("Confirm new password", { exact: true }).fill("Replacement-test-password-43");
  await page.getByRole("button", { name: "Change password", exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in\?passwordChanged=1$/);
  expect((await context.cookies()).some((cookie) => cookie.name === "betna_session")).toBe(false);
});

test("admin invites a territory-limited verifier and can revoke the invitation", async ({ page, context }) => {
  await staffSession(context);
  await page.goto("/en/admin");
  await page.getByRole("link", { name: "Staff access" }).click();
  await page.getByLabel("Staff email").fill("new-verifier@example.test");
  await chooseAppOption(page, "Role", "Verifier");
  await page.getByLabel("Nairobi — Kenya").check();
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByRole("status")).toContainText("queued");
  const row = page.getByRole("article").filter({ hasText: "new-verifier@example.test" });
  await expect(row).toContainText("Verifier");
  await row.getByRole("button", { name: "Revoke invitation" }).click();
  await expect(row).toContainText("Revoked");
});

test("invited staff set their own password without supplying a role", async ({ page }) => {
  await page.goto(`/en/sign-in/invitation#token=${"a".repeat(43)}`);
  await page.getByLabel("First name").fill("New");
  await page.getByLabel("Last name").fill("Staff");
  await page.getByLabel("New password", { exact: true }).fill("New-test-staff-password-44");
  await page.getByLabel("Confirm new password", { exact: true }).fill("New-test-staff-password-44");
  await expect(page.getByRole("combobox", { name: "Role", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Activate staff account" }).click();
  await expect(page.getByRole("status")).toContainText("ready");
  await expect(page.getByRole("link", { name: "Continue to sign in" })).toHaveAttribute("href", "/en/sign-in");
});

test("admin can reach and revoke older invitations then return to newest", async ({ page, context }) => {
  await staffSession(context);
  await page.goto("/en/admin/staff");
  await page.getByRole("link", { name: "Older invitations" }).click();
  await expect(page).toHaveURL(/cursor=/);
  const older = page.getByRole("article").filter({ hasText: "old-pending@example.test" });
  await older.getByRole("button", { name: "Revoke invitation" }).click();
  await expect(older).toContainText("Revoked");
  await expect(page.getByRole("link", { name: "Older invitations" })).toHaveCount(0);
  await page.getByRole("link", { name: "Newest invitations" }).click();
  await expect(page).toHaveURL(/\/en\/admin\/staff$/);
});

test("verifiers cannot open staff administration and missing invitation links are explained", async ({ page, context }) => {
  await staffSession(context, "VERIFIER");
  await page.goto("/en/admin/staff");
  await expect(page).toHaveURL(/\/en\/verifier/);
  await context.clearCookies();
  await page.goto("/en/sign-in/invitation");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("invitation link");
  await expect(page.getByRole("button", { name: "Activate staff account" })).toHaveCount(0);
});

test("admin direct approval uses an accessible reason dialog", async ({ page, context }) => {
  await staffSession(context);
  let directApprovalRequests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/direct-approve")) directApprovalRequests += 1;
  });

  await page.goto("/en/admin/verification");
  await page.getByRole("button", { name: "Approve directly (admin)" }).click();

  const dialog = page.getByRole("dialog", { name: "Approve draft directly" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Approve and record" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  expect(directApprovalRequests).toBe(0);

  await page.getByRole("button", { name: "Approve directly (admin)" }).click();
  await dialog.getByLabel("Reason for bypassing verifier review").fill("Manual identity check completed");
  await expect(dialog.getByRole("button", { name: "Approve and record" })).toBeEnabled();
  await dialog.getByRole("button", { name: "Approve and record" }).click();
  await expect(page.getByRole("heading", { name: "Admin review home" })).toHaveCount(0);
  await expect(page.getByText("No synchronized inspections are waiting for review.", { exact: true })).toBeVisible();
  await expect(page.locator("p.form-success")).toContainText("listing is now verified");
  expect(directApprovalRequests).toBe(1);
});
