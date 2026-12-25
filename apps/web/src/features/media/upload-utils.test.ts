import { describe, expect, it } from "vitest";
import { readUploadError } from "./upload-utils";

describe("readUploadError", () => {
  it("keeps a safe API message for an HTTP 500 response", async () => {
    const response = new Response(
      JSON.stringify({ message: "Image storage is temporarily unavailable" }),
      { status: 500, headers: { "content-type": "application/json" } },
    );

    await expect(readUploadError(response, "Upload failed")).resolves.toBe(
      "Image storage is temporarily unavailable",
    );
  });

  it("falls back when the upstream response is not JSON", async () => {
    const response = new Response("bad gateway", { status: 502 });

    await expect(readUploadError(response, "Upload failed")).resolves.toBe(
      "Upload failed",
    );
  });
});
