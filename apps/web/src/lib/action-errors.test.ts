import { describe, expect, it } from "vitest";
import { readActionError } from "./action-errors";

describe("readActionError", () => {
  it("returns a safe server message from a JSON response", async () => {
    const response = new Response(
      JSON.stringify({ message: "Only draft inspections can be approved" }),
      {
        status: 409,
        headers: { "content-type": "application/json" },
      },
    );

    await expect(readActionError(response, "Action failed")).resolves.toBe(
      "Only draft inspections can be approved",
    );
  });

  it("reads the actionable message from a framework-shaped error response", async () => {
    const response = new Response(
      JSON.stringify({
        statusCode: 409,
        message: {
          statusCode: 409,
          message: "This listing is no longer awaiting verification.",
          error: "Conflict",
        },
      }),
      {
        status: 409,
        headers: { "content-type": "application/json" },
      },
    );

    await expect(readActionError(response, "Action failed")).resolves.toBe(
      "This listing is no longer awaiting verification.",
    );
  });

  it("joins validation messages and hides internal errors", async () => {
    const response = new Response(
      JSON.stringify({ message: ["Email is invalid", "Role is required"] }),
      {
        status: 400,
        headers: { "content-type": "application/json" },
      },
    );
    await expect(readActionError(response, "Action failed")).resolves.toBe(
      "Email is invalid Role is required",
    );

    const internal = new Response(
      JSON.stringify({ message: "Internal server error", requestId: "req-approval-123" }),
      {
        status: 500,
        headers: { "content-type": "application/json" },
      },
    );
    await expect(readActionError(internal, "Action failed")).resolves.toBe(
      "Action failed (Reference: req-approval-123)",
    );
  });

  it("falls back when the response is not JSON", async () => {
    const response = new Response("gateway unavailable", { status: 502 });
    await expect(readActionError(response, "Upload failed")).resolves.toBe(
      "Upload failed",
    );
  });

  it("does not replace localized copy with a generic framework status", async () => {
    const response = new Response(
      JSON.stringify({ message: "Forbidden resource" }),
      {
        status: 403,
        headers: { "content-type": "application/json" },
      },
    );
    await expect(
      readActionError(response, "You are not authorized"),
    ).resolves.toBe("You are not authorized");
  });
});
