import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicProperties, getPublicProperty } from "./data";

describe("public discovery failure states", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("does not disguise a search outage as an empty result", async () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api.test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"message":"Unavailable"}', { status: 503 })));
    await expect(getPublicProperties()).rejects.toMatchObject({ status: 503 });
  });
  it("returns null only for a genuinely missing property", async () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api.test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 404 })));
    await expect(getPublicProperty("missing", "en")).resolves.toBeNull();
  });
  it("does not turn a property API outage into a not-found page", async () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api.test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 502 })));
    await expect(getPublicProperty("existing", "en")).rejects.toMatchObject({ status: 502 });
  });
});
