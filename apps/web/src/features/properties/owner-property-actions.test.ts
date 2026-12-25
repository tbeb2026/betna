import { describe, expect, it } from "vitest";
import {
  canSubmitOwnerProperty,
  ownerPropertySubmitPath,
} from "./owner-property-actions-utils";

describe("owner property actions", () => {
  it("only offers submission for drafts", () => {
    expect(canSubmitOwnerProperty("DRAFT")).toBe(true);
    expect(canSubmitOwnerProperty("PENDING_REVIEW")).toBe(false);
    expect(canSubmitOwnerProperty("PUBLISHED")).toBe(false);
    expect(canSubmitOwnerProperty("REJECTED")).toBe(false);
  });

  it("builds a safe submit endpoint for the card action", () => {
    expect(ownerPropertySubmitPath("property/with spaces")).toBe(
      "/owner/properties/property%2Fwith%20spaces/submit",
    );
  });
});
