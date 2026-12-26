import { describe, expect, it } from "vitest";
import {
  assignmentPath,
  canAssignInspection,
  canSubmitDirectApproval,
  directApprovalPath,
  isDirectApprovalResult,
} from "./admin-review-actions";

describe("admin verification assignment action", () => {
  it("offers assignment only for draft inspections with eligible verifiers", () => {
    expect(canAssignInspection("DRAFT", [{ id: "verifier-1", name: "Field Verifier" }])).toBe(true);
    expect(canAssignInspection("DRAFT", [])).toBe(false);
    expect(canAssignInspection("READY_FOR_REVIEW", [{ id: "verifier-1", name: "Field Verifier" }])).toBe(false);
  });

  it("builds an encoded assignment BFF path", () => {
    expect(assignmentPath("inspection/with spaces")).toBe(
      "/verification/inspections/inspection%2Fwith%20spaces/assign",
    );
  });

  it("builds an encoded direct-approval BFF path", () => {
    expect(directApprovalPath("inspection/with spaces")).toBe(
      "/verification/inspections/inspection%2Fwith%20spaces/direct-approve",
    );
  });

  it("allows direct approval only with a trimmed reason while idle", () => {
    expect(canSubmitDirectApproval("Manual identity check completed", false, "DRAFT")).toBe(true);
    expect(canSubmitDirectApproval("   ", false, "DRAFT")).toBe(false);
    expect(canSubmitDirectApproval("Manual identity check completed", true, "DRAFT")).toBe(false);
    expect(canSubmitDirectApproval("Manual identity check completed", false, "READY_FOR_REVIEW")).toBe(false);
  });

  it("only accepts a server response that confirms both approval states", () => {
    expect(isDirectApprovalResult({
      inspectionStatus: "APPROVED",
      propertyStatus: "VERIFIED",
    })).toBe(true);
    expect(isDirectApprovalResult({ inspectionStatus: "APPROVED" })).toBe(false);
    expect(isDirectApprovalResult({
      inspectionStatus: "APPROVED",
      propertyStatus: "PENDING_REVIEW",
    })).toBe(false);
  });
});
