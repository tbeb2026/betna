import { describe, expect, it } from "vitest";
import { readDemoConfig } from "../../prisma/seed-demo";

describe("demo seed configuration", () => {
  it("requires operator-supplied credentials", () => {
    expect(() => readDemoConfig({})).toThrow(
      "DEMO_OWNER_EMAIL and DEMO_OWNER_PASSWORD are required",
    );
  });

  it("rejects passwords shorter than the application minimum", () => {
    expect(() =>
      readDemoConfig({
        DEMO_OWNER_EMAIL: "owner@example.test",
        DEMO_OWNER_PASSWORD: "short",
        DEMO_ADMIN_EMAIL: "admin@example.test",
        DEMO_ADMIN_PASSWORD: "also-short",
      }),
    ).toThrow("12–200 characters");
  });

  it("rejects malformed email addresses", () => {
    expect(() =>
      readDemoConfig({
        DEMO_OWNER_EMAIL: "owner",
        DEMO_OWNER_PASSWORD: "owner-password-12",
        DEMO_ADMIN_EMAIL: "admin@example.test",
        DEMO_ADMIN_PASSWORD: "admin-password-12",
      }),
    ).toThrow("valid email addresses");
  });

  it("normalizes emails and returns all demo credentials", () => {
    expect(
      readDemoConfig({
        DEMO_OWNER_EMAIL: " Owner@Example.Test ",
        DEMO_OWNER_PASSWORD: "owner-password-12",
        DEMO_ADMIN_EMAIL: " Admin@Example.Test ",
        DEMO_ADMIN_PASSWORD: "admin-password-12",
      }),
    ).toEqual({
      ownerEmail: "owner@example.test",
      ownerPassword: "owner-password-12",
      adminEmail: "admin@example.test",
      adminPassword: "admin-password-12",
    });
  });
});
