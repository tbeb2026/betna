import { describe, expect, it, vi } from "vitest";
import { buildProxyHeaders, proxyUpstreamRequest } from "./[...path]/route";

describe("BFF API proxy", () => {
  it("does not forward hop-by-hop or browser session headers upstream", () => {
    const headers = buildProxyHeaders(
      new Headers({
        Authorization: "Bearer stale",
        Cookie: "betna_session=secret",
        Host: "betna.tibeblearning.com",
        "Content-Length": "12",
        "Transfer-Encoding": "chunked",
        Connection: "keep-alive",
        "Content-Type": "application/json",
      }),
      "fresh-token",
    );

    expect(headers.get("authorization")).toBe("Bearer fresh-token");
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("cookie")).toBeNull();
    expect(headers.get("host")).toBeNull();
    expect(headers.get("content-length")).toBeNull();
    expect(headers.get("transfer-encoding")).toBeNull();
    expect(headers.get("connection")).toBeNull();
  });

  it("retries the public API origin when the private origin is unreachable", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("private DNS failed"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const response = await proxyUpstreamRequest({
      request: new Request("http://web.test/api/bff/media/upload-target", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId: "property-1" }),
      }),
      token: "session-token",
      upstreamUrls: ["http://api:4000/media/upload-target", "https://api.example.test/media/upload-target"],
      fetcher,
      failureMessage: "Betna could not reach the upload service. Try again in a moment.",
    });

    expect(response.status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1][0]).toBe("https://api.example.test/media/upload-target");
  });

  it("returns 503 only after every configured origin fails", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("API offline"));

    const response = await proxyUpstreamRequest({
      request: new Request("http://web.test/api/bff/media/upload-target", { method: "POST", body: "{}" }),
      token: "session-token",
      upstreamUrls: ["http://api:4000/media/upload-target", "https://api.example.test/media/upload-target"],
      fetcher,
      failureMessage: "Betna could not reach the upload service. Try again in a moment.",
    });

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      statusCode: 503,
      message: "Betna could not reach the upload service. Try again in a moment.",
    });
  });
});
