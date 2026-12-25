import { describe, expect, it } from "vitest";
import { normalizeCoordinate, coordinatesFromProperty } from "./location-utils";

describe("location utilities", () => {
  it("normalizes map coordinates to six decimal places", () => {
    expect(normalizeCoordinate(-1.29212345)).toBe(-1.292123);
    expect(normalizeCoordinate(36.78759999)).toBe(36.7876);
  });

  it("uses separate public and private coordinates", () => {
    expect(
      coordinatesFromProperty({
        publicLatitude: "-1.2921",
        publicLongitude: 36.7875,
        exactLatitude: -1.2901,
        exactLongitude: "36.7895",
      }),
    ).toEqual({
      public: { latitude: -1.2921, longitude: 36.7875 },
      exact: { latitude: -1.2901, longitude: 36.7895 },
    });
  });
});
