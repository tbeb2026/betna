import { describe, expect, it, vi } from "vitest";
import { ConflictException } from "@nestjs/common";
import { StructuredExceptionFilter } from "./structured-exception.filter";

function makeHost(request: Record<string, unknown>) {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  return {
    host: {
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => request,
      }),
    } as any,
    status,
    json,
  };
}

describe("StructuredExceptionFilter", () => {
  it("propagates a safe incoming request ID in the response and log", () => {
    const filter = new StructuredExceptionFilter();
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { host, status, json } = makeHost({
      method: "POST",
      originalUrl: "/verification/inspections/inspection-1/direct-approve",
      headers: { "x-request-id": "req-approval-123" },
    });

    filter.catch(new Error("database unavailable"), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        message: "Internal server error",
        requestId: "req-approval-123",
      }),
    );
    expect(errorLog).toHaveBeenCalledWith(expect.stringContaining("req-approval-123"));
    errorLog.mockRestore();
  });

  it("generates a request ID when the client did not provide one", () => {
    const filter = new StructuredExceptionFilter();
    const { host, json } = makeHost({ method: "POST", url: "/verification/inspections" });

    filter.catch(new Error("unexpected failure"), host);

    const response = json.mock.calls[0]?.[0];
    expect(response.requestId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("keeps the actionable message at the public response boundary", () => {
    const filter = new StructuredExceptionFilter();
    const { host, status, json } = makeHost({
      method: "POST",
      url: "/verification/inspections/inspection-1/direct-approve",
      headers: {},
    });

    filter.catch(
      new ConflictException("This listing is no longer awaiting verification."),
      host,
    );

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        message: "This listing is no longer awaiting verification.",
      }),
    );
  });
});
