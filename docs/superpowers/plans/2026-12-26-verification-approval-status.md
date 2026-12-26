# Verification Approval Status Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make admin direct approval reliably report its committed state, give actionable errors, and leave a visible success confirmation after the approved item leaves the queue.

**Architecture:** The database transaction remains authoritative. The API returns a typed approval result and treats notification enqueue as a reported side effect. A request reference is attached to unexpected API errors, and a client queue wrapper owns a persistent status banner across `router.refresh()`.

**Tech Stack:** NestJS, Prisma, Next.js App Router, React, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-26-verification-approval-status.md`

## Global Constraints

- Direct approval remains ADMIN-only and requires a non-empty audit reason.
- A committed approval must not be reported as failed because notification delivery failed.
- Unexpected errors must not expose stack traces, credentials, or provider details.
- The success message must confirm both inspection approval and property verification.

## Review Focus

- Notification enqueue rejects after the transaction commits: API returns approved state with `DEFERRED`, not 500. (Task 1)
- A stale inspection or property is approved concurrently: API returns an actionable conflict and does not mutate state. (Task 1)
- An unexpected 500 reaches the browser: response includes a safe reference and UI displays it. (Task 2)
- The approved item disappears after refresh: page-level success remains visible. (Task 3)
- A 200 response lacks the required approval fields: UI refuses to claim success. (Task 3)

---

### Task 1: Return an explicit approval result and isolate notification failure

**Files:**
- Modify: `apps/api/src/verification/inspections.service.ts`
- Modify: `apps/api/src/verification/inspections.service.spec.ts`
- Modify: `apps/api/src/verification/inspections.controller.spec.ts`

**Interfaces:**
- Produces `DirectApprovalResult` with `inspectionId`, `propertyId`, `inspectionStatus`, `propertyStatus`, and `notificationStatus` (`QUEUED`, `DEFERRED`, or `SKIPPED`).
- Keeps the existing `adminDirectApprove(inspectionId, actor, reason)` signature.

- [ ] **Step 1: Write failing service tests** for the explicit result, queued notification, deferred notification, and actionable stale-state conflict messages.
- [ ] **Step 2: Run the focused API tests and verify they fail** because the current method returns a raw inspection and the notification helper has no status.
- [ ] **Step 3: Implement the minimal result type and notification status return** in `inspections.service.ts`; keep the transaction and audit write unchanged.
- [ ] **Step 4: Run the focused API tests and verify they pass.**
- [ ] **Step 5: Commit** with `git commit -m "return explicit verification approval status"`.

### Task 2: Add safe request references to unexpected API errors

**Files:**
- Modify: `apps/api/src/observability/structured-exception.filter.ts`
- Create: `apps/api/src/observability/structured-exception.filter.spec.ts`
- Modify: `apps/web/src/lib/action-errors.ts`
- Modify: `apps/web/src/lib/action-errors.test.ts`

**Interfaces:**
- API error JSON adds `requestId` for every response produced by the global exception filter.
- `readActionError` keeps its existing signature and appends `Reference: <requestId>` only when a safe request ID is present.

- [ ] **Step 1: Write failing filter and parser tests** for request ID generation/propagation and reference text on an internal error.
- [ ] **Step 2: Run the focused API and web tests and verify they fail** because no request ID is returned or displayed.
- [ ] **Step 3: Implement request ID generation, structured logging, and safe parser formatting.**
- [ ] **Step 4: Run the focused tests and verify they pass.**
- [ ] **Step 5: Commit** with `git commit -m "add traceable verification error responses"`.

### Task 3: Keep approval confirmation visible in the admin queue

**Files:**
- Create: `apps/web/src/features/verification/admin-review-queue.tsx`
- Modify: `apps/web/src/features/verification/admin-review-actions.tsx`
- Modify: `apps/web/src/features/verification/admin-review-actions.test.ts`
- Modify: `apps/web/src/app/[locale]/admin/verification/page.tsx`
- Modify: `apps/web/src/i18n/messages/en.json`
- Modify: `apps/web/src/i18n/messages/ti.json`
- Modify: `apps/web/e2e/mock-auth-api.mjs`
- Modify: `apps/web/e2e/staff-access.spec.ts`

**Interfaces:**
- `AdminReviewActions` accepts optional `onSuccess(message: string)`.
- `isDirectApprovalResult(value: unknown)` validates `inspectionStatus === "APPROVED"` and `propertyStatus === "VERIFIED"`.
- `AdminReviewQueue` owns a page-level `role="status"` banner and renders the existing action cards.

- [ ] **Step 1: Write failing helper/E2E assertions** for rejecting an unconfirmed 200 response and retaining the success banner after refresh.
- [ ] **Step 2: Run the focused web tests and E2E test and verify they fail** with the current raw response and card-local message behavior.
- [ ] **Step 3: Implement response validation, success callback, queue wrapper, and localized actionable messages.**
- [ ] **Step 4: Run focused unit tests and the staff-access Playwright test; verify they pass.**
- [ ] **Step 5: Commit** with `git commit -m "show persistent verification approval status"`.

### Task 4: Full verification and delivery

- [ ] Run API typecheck, web typecheck, API tests, web tests, lint, and the relevant Playwright test.
- [ ] Inspect the diff and confirm no credentials, stack traces, or private location data are exposed.
- [ ] Push `dev`, create/update the PR, and monitor CI before asking to merge.
