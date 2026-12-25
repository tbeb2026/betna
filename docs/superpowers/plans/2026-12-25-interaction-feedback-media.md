# Interaction feedback and media reliability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Improve dropdowns, actionable errors, spacing, and the listing-image path without weakening existing authorization or media safety rules.

**Architecture:** Add two focused web primitives (`Select` and action-error parsing), migrate all app-owned selects to the primitive, then add regression coverage at unit and browser/API boundaries. The server keeps signed storage and status gates; tests pin the clean-media projection and failure messages.

**Tech Stack:** Next.js/React/TypeScript, Vitest, Playwright, NestJS/Prisma.

**Spec:** `docs/superpowers/specs/2026-12-25-interaction-feedback-media.md`

## Global Constraints

- Do not expose internal server errors or stack traces to users.
- Keep direct approval limited to the API-approved inspection/property states.
- Keep listing media private until a clean scan and public projection.
- Use existing dependencies; do not add a UI library for this change.

## Review Focus

- Keyboard selection and form submission with the custom listbox: covered by the Select browser test.
- API error bodies that contain a string, array, malformed JSON, or internal-error text: covered by action-error unit tests.
- Direct approval conflict feedback: covered by action-error/action component regression coverage.
- Failed scan/variant generation and public media projection: covered by media service/scan tests.
- Responsive form spacing and long labels: covered by lint/typecheck and browser interaction checks.

### Task 1: Safe action errors

**Files:** Create `apps/web/src/lib/action-errors.ts` and its test; modify raw-fetch action components.

- [ ] Write failing tests for JSON string/array messages, malformed bodies, and internal-error fallback.
- [ ] Implement `readActionError` and wire it into review, publishing, commissions, inquiries, availability, and other raw-fetch actions.
- [ ] Run focused and full web unit tests.

### Task 2: Shared app Select

**Files:** Create `apps/web/src/components/ui/select.tsx`; modify every app-owned select and global CSS; add a Playwright regression.

- [ ] Add a failing browser test that expects a styled listbox and selection on the public inquiry/search flow.
- [ ] Implement the controlled, accessible trigger/listbox and migrate all seven app dropdown locations.
- [ ] Add spacing and focus styles, then run the browser test, lint, typecheck, and build.

### Task 3: Media round trip

**Files:** Inspect and modify media projection/uploader only where tests identify a gap; extend media tests.

- [ ] Add/extend a regression proving clean listing media is returned as signed public URLs and variants survive derivative failure.
- [ ] Verify the uploader retains actionable errors and refreshes saved media state after completion.
- [ ] Run API media tests and the media E2E suite.

### Task 4: Integration verification

- [ ] Run web lint, typecheck, unit tests, build, focused E2E, and API test suites.
- [ ] Review the diff for unsafe error leakage and regressions.
- [ ] Commit, push `dev`, open a PR, and monitor CI.
