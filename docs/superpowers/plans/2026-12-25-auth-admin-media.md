# Authentication, Admin Override, and Media Reliability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship actionable sign-in failures, an audited admin-only direct approval path, and a reliable BFF media upload boundary without weakening existing verification or media security.

**Architecture:** Keep normal inspection review and direct approval as separate service/controller paths. Make the API authentication exception an HTTP 401, preserve sign-in form state in the client, and harden the Next BFF proxy with sanitized headers and a private-to-public API fallback. The signed storage upload and scan pipeline remains unchanged.

**Tech Stack:** NestJS, Prisma, Next.js App Router, React server actions, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-auth-admin-media-design.md`

## Global Constraints

- Authentication failures must not reveal whether an account exists.
- Direct approval is admin-only, reason-required, atomic, and audited.
- The existing verifier evidence/checklist gate and media type/size/scan checks remain intact.
- No production secrets, storage credentials, or user-uploaded photo bytes are committed.

## Review Focus

- Invalid credentials must produce a client-visible 401 and preserve fields — covered by API/auth and browser sign-in tests.
- Direct approval of a rejected/fraud/terminal property must fail without state changes — covered by service tests.
- A direct approval transaction that cannot write its audit event must roll back — covered by service transaction test.
- A request with proxy hop-by-hop headers must not forward them — covered by BFF header test.
- Private API network failure with a reachable public origin must retry safely, while two failures return 503 — covered by BFF proxy tests.

### Task 1: Make authentication failures actionable

**Files:**
- Modify: `apps/api/src/auth/session.service.ts`
- Modify: `apps/web/src/app/[locale]/sign-in/auth-form.tsx`
- Modify: `apps/web/e2e/auth-journey.spec.ts`
- Test: existing API auth suite and the updated Playwright sign-in test

- [ ] **Step 1: Update the browser test expectation** so an invalid sign-in keeps the password value as well as the email and checks the actionable credential text.
- [ ] **Step 2: Run the focused browser test and verify it fails** because the current effect clears the password and the API currently serializes `AuthenticationError` as a 500.
- [ ] **Step 3: Make `AuthenticationError` an HTTP 401** while preserving its generic message and `status` compatibility for existing service callers/tests.
- [ ] **Step 4: Remove the password-clearing effect** from `AuthForm`; keep controlled email/password state and the existing error rendering.
- [ ] **Step 5: Run focused API and browser tests** and verify both pass.

### Task 2: Add the atomic admin direct-approval path

**Files:**
- Modify: `apps/api/src/verification/inspections.controller.ts`
- Modify: `apps/api/src/verification/inspections.service.ts`
- Modify: `apps/api/src/verification/inspections.service.spec.ts`
- Modify: `apps/api/src/verification/inspections.controller.spec.ts`
- Modify: `apps/web/src/features/verification/admin-review-actions.tsx`
- Modify: `apps/web/src/features/verification/admin-review-actions.test.ts`
- Modify: `apps/web/src/i18n/messages/en.json`
- Modify: `apps/web/src/i18n/messages/ti.json`

- [ ] **Step 1: Write service/controller tests** for a valid reasoned direct approval, non-admin rejection, invalid lifecycle rejection, audit rollback, and the controller body forwarding.
- [ ] **Step 2: Run the focused API tests and verify they fail** because no direct-approval method/route exists.
- [ ] **Step 3: Add `DirectApproveInspectionDto` and `POST /verification/inspections/:id/direct-approve`** guarded with `@Roles("ADMIN")`, passing the authenticated actor and trimmed reason to the service.
- [ ] **Step 4: Implement `InspectionsService.adminDirectApprove`** with a transaction lock, DRAFT/property-state preconditions, required reason, APPROVED/VERIFIED transitions, `INSPECTION_DIRECT_APPROVED` audit metadata, and owner notification after commit.
- [ ] **Step 5: Add an admin UI control** with an explicit reason field and confirmation before calling the new endpoint; keep normal assignment and review controls unchanged.
- [ ] **Step 6: Run focused API/UI tests and verify they pass.**

### Task 3: Harden the BFF media boundary

**Files:**
- Modify: `apps/web/src/app/api/bff/[...path]/route.ts`
- Create: `apps/web/src/app/api/bff/bff-route.test.ts`
- Modify: `apps/web/src/features/media/upload-utils.ts`
- Modify: `apps/web/src/features/media/upload-utils.test.ts`
- Modify: `apps/web/src/features/media/uploader.tsx`
- Modify: `apps/web/e2e/media-upload.spec.ts`

- [ ] **Step 1: Add failing BFF tests** for stripping hop-by-hop headers, retrying a failed private origin on the public origin, and returning 503 after both fail.
- [ ] **Step 2: Run the focused BFF tests and verify they fail** against the current single-origin proxy and 502 response.
- [ ] **Step 3: Implement a tested proxy helper** that builds a sanitized header set, attempts the internal origin first, then the public origin when distinct, and returns a stable 503 message only after both fail.
- [ ] **Step 4: Update the uploader’s network fallback copy** while preserving selected files for retry.
- [ ] **Step 5: Run the focused media unit/E2E tests and verify they pass.**

### Task 4: Full verification and handoff

**Files:**
- No additional source files unless a test exposes a regression.

- [ ] **Step 1: Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and the relevant Playwright specs.**
- [ ] **Step 2: Run `git diff --check` and inspect the final diff for security/regression issues.**
- [ ] **Step 3: Commit the completed changes on `dev`, push `dev`, and report the updated PR/CI status without merging `main`.**
