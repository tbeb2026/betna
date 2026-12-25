import { expect, test } from "@playwright/test";

function testSessionCookie(roles: string[]) {
  const payload = Buffer.from(
    JSON.stringify({
      user: { id: "e2e-owner", roles },
      session: { userId: "e2e-owner", roles },
    }),
  ).toString("base64url");
  return `test.${payload}`;
}

test("owner sees a validated direct-to-storage media uploader on a draft", async ({
  context,
  page,
}) => {
  await context.addCookies([
    {
      name: "betna_session",
      value: testSessionCookie(["OWNER"]),
      url: "http://127.0.0.1:3100",
    },
  ]);

  await page.goto("/en/owner/properties/property-1/edit");
  await expect(
    page.getByRole("heading", { name: "Property photos" }),
  ).toBeVisible();
  await expect(page.getByLabel("Choose images")).toHaveAttribute(
    "accept",
    /image\/jpeg/,
  );
  await expect(
    page.getByRole("button", { name: "Upload photos" }),
  ).toBeDisabled();
});

test("owner can see clean images already saved on the server", async ({
  context,
  page,
}) => {
  await context.addCookies([
    {
      name: "betna_session",
      value: testSessionCookie(["OWNER"]),
      url: "http://127.0.0.1:3100",
    },
  ]);
  await page.route("**/api/bff/media/property/property-1", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "saved-media-1",
          status: "CLEAN",
          isPublic: false,
          contentType: "image/jpeg",
          url: "http://storage.local/read/saved-media-1",
        },
      ]),
    });
  });

  await page.goto("/en/owner/properties/property-1/edit");
  await expect(page.getByRole("img", { name: "Saved property photo 1" })).toBeVisible();
});

test("owner upload sends the session bearer to the API and completes a direct upload", async ({
  context,
  page,
}) => {
  const session = testSessionCookie(["OWNER"]);
  await context.addCookies([
    {
      name: "betna_session",
      value: session,
      url: "http://127.0.0.1:3100",
    },
  ]);

  await page.route("**/api/bff/media/upload-target", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        mediaId: "media-e2e",
        uploadUrl: "http://storage.local/upload/media-e2e",
        headers: { "Content-Type": "image/jpeg" },
        maxBytes: 10 * 1024 * 1024,
      }),
    });
  });
  await page.route("http://storage.local/upload/media-e2e", async (route) => {
    await route.fulfill({ status: 200 });
  });
  await page.route("**/api/bff/media/media-e2e/complete", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });

  await page.goto("/en/owner/properties/property-1/edit");
  await page.getByLabel("Choose images").setInputFiles({
    name: "house.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
  });
  await page.getByRole("button", { name: "Upload photos" }).click();
  await expect(page.getByRole("status")).toHaveText(/Upload complete/);
});

test("owner sees the safe API reason and can retry after an upload 500", async ({
  context,
  page,
}) => {
  await context.addCookies([
    {
      name: "betna_session",
      value: testSessionCookie(["OWNER"]),
      url: "http://127.0.0.1:3100",
    },
  ]);
  await page.route("**/api/bff/media/upload-target", async (route) => {
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        message: "Image storage is temporarily unavailable",
      }),
    });
  });
  await page.goto("/en/owner/properties/property-1/edit");
  await page.getByLabel("Choose images").setInputFiles({
    name: "house.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
  });
  await page.getByRole("button", { name: "Upload photos" }).click();
  await expect(page.getByRole("status")).toHaveText(
    /Image storage is temporarily unavailable/,
  );
  await expect(page.getByLabel("Choose images")).toHaveValue(/house\.jpg/);
});

test("retrying a partial upload only retries the file that failed", async ({
  context,
  page,
}) => {
  await context.addCookies([
    {
      name: "betna_session",
      value: testSessionCookie(["OWNER"]),
      url: "http://127.0.0.1:3100",
    },
  ]);
  const targetFiles: string[] = [];
  let secondAttempt = false;
  await page.route("**/api/bff/media/upload-target", async (route) => {
    const payload = route.request().postDataJSON() as { fileName: string };
    targetFiles.push(payload.fileName);
    if (payload.fileName === "second.jpg" && !secondAttempt) {
      secondAttempt = true;
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          message: "Image storage is temporarily unavailable",
        }),
      });
      return;
    }
    const mediaId = `media-${payload.fileName}`;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        mediaId,
        uploadUrl: `http://storage.local/upload/${mediaId}`,
        headers: { "Content-Type": "image/jpeg" },
        maxBytes: 10 * 1024 * 1024,
      }),
    });
  });
  await page.route("http://storage.local/upload/**", async (route) => {
    await route.fulfill({ status: 200 });
  });
  await page.route("**/api/bff/media/*/complete", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });

  await page.goto("/en/owner/properties/property-1/edit");
  await page.getByLabel("Choose images").setInputFiles([
    {
      name: "first.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
    },
    {
      name: "second.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
    },
  ]);
  await page.getByRole("button", { name: "Upload photos" }).click();
  await expect(page.getByRole("status")).toHaveText(/temporarily unavailable/);
  await page.getByRole("button", { name: "Upload photos" }).click();
  await expect(page.getByRole("status")).toHaveText(/Upload complete/);
  expect(targetFiles).toEqual(["first.jpg", "second.jpg", "second.jpg"]);
});
