import { describe, expect, it } from "vitest";
import { readUploadError, uploadErrorMessage } from "./upload-utils";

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

  it("uses a clear retry message for a network failure", async () => {
    const response = new Response(null, { status: 503 });

    await expect(
      readUploadError(
        response,
        "Betna could not reach the upload service. Try again in a moment.",
      ),
    ).resolves.toBe("Betna could not reach the upload service. Try again in a moment.");
  });

  it("maps browser network errors to an actionable retry message", () => {
    expect(
      uploadErrorMessage(
        new TypeError("Failed to fetch"),
        "Upload failed",
        "Betna could not reach the upload service. Try again in a moment.",
      ),
    ).toBe("Betna could not reach the upload service. Try again in a moment.");
  });
});
