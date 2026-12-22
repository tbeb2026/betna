# Invitation follow-up implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix the two reported staff invitation usability issues, verify the accumulated dev changes, and push dev as requested.

**Architecture:** Keep the existing Next.js/NestJS/Prisma design. Use cursor pagination (100 invitations per page, stable createdAt/id ordering) and validate invitation state immediately before the notification worker calls the email provider.

**Tech Stack:** TypeScript, Next.js, NestJS, Prisma, Vitest, Playwright, PostgreSQL.

**Spec:** This document's Design section supplements `docs/staff-access.md`.

## Design

Admin can follow Older invitations repeatedly and return to Newest invitations. All existing authorization and revoke controls remain. The API returns `{ items, nextCursor }`; a UUID cursor identifies the last visible row. Invalid or unknown cursors fail with 400. Equal timestamps cannot cause omissions or duplicates. New invitations arriving between pages do not shift older results.

Before each staff email attempt (including retries), the worker loads the invitation identified by its existing idempotency key. Missing, revoked, accepted, expired, mismatched-recipient or no-longer-authorized-inviter messages become terminal CANCELLED without contacting the provider. Database failures must not allow delivery. Other notification types retain existing behavior. Email already handed to the provider cannot be recalled; acceptance still rejects invalid links.

Approaches: cursor navigation avoids offset shifts and unbounded loading. Worker validation covers revocation, replacements, expiry and legacy queued messages without a new schema or brittle email-body parsing; transaction-only queue cancellation would miss expiry and previously claimed rows.

## Global constraints

- Stay on existing dev; no new worktrees, no force push, no production deployment.
- Preserve and include the previously requested guest/auth/staff changes after verification.
- No default credentials committed; bootstrap uses deployment secrets.
- No new dependencies or database migration for these two follow-ups.

## Review focus

- Equal timestamps and newly inserted invitations between pages: no skipped older invitations.
- Malformed/unknown cursors: reject safely, preserve admin authorization.
- Failed/stale email attempts: recheck invitation state before retry.
- Provider or database failure: no invalid email delivery; retry stays bounded by existing lease policy.
- Other notification types: unchanged delivery and worker fencing.

### Task 1: Paginated administration

**Files:** staff-invitations service/controller/spec, staff HTTP tests, admin/staff page, en/ti messages, browser mock and staff browser tests, focused PostgreSQL test.

**Interfaces:** list(cursor?: string) returns `{ items, nextCursor: string | null }`; GET invitations accepts optional UUID cursor; web consumes same envelope.

- [x] Write tests for 101 rows, terminal page, malformed cursor, and older-page revoke/navigation.
- [x] Run targeted Vitest/browser tests; Expected: FAIL before pagination exists.
- [x] Implement stable keyset pagination and localized Older/Newest links.
- [x] Run targeted tests; Expected: PASS. Verify equal timestamps and inter-page insert against PostgreSQL.

### Task 2: Suppress invalid invitation delivery

**Files:** notifications.service.ts/spec and focused PostgreSQL staff test.

**Interfaces:** existing STAFF_INVITED idempotency key resolves invitation; CANCELLED is terminal and clears lease/retry metadata.

- [x] Add failing provider-boundary tests for revoked, accepted, expired, missing, unauthorized and mismatched invitation; valid invitation still delivers; database outage never sends.
- [x] Run targeted notification tests; Expected: FAIL for invalid invitation sends.
- [x] Validate immediately before provider call; fence cancellation by processing token.
- [x] Run notification tests and actual DB replacement/revoke checks; Expected: PASS.

## Final verification and delivery

- [x] Run `pnpm test`, API HTTP tests, full browser suite, lint, typecheck, build, focused PostgreSQL tests, and diff check. Expected: all runnable checks pass; explicitly report pre-existing skips/limitations.
- [x] Independent review under requesting-code-review skill; address important findings with regression tests.
- [x] Update operational documentation and this progress record.
- [ ] Fetch origin main/dev, preserve remote changes, confirm main ancestry; commit reviewed task files, push dev without force, confirm remote SHA matches HEAD.

## Progress / rulings

- User requested planned tested fixes and push; implementation proceeds inline on existing dev. This document is the durable task ledger; no additional worktree.
- Pre-flight: Task 1 API envelope must match web/mock consumers. Task 2 uses existing idempotency keys and does not depend on pagination.
- Task 1: complete. Pagination tests failed on old array response/missing validation; browser failed waiting for Older invitations. Updated implementation: targeted staff browser 5/5, API HTTP 19/19, focused PostgreSQL 3/3 (including equal timestamps, insert and older revoke).
- Task 2: complete. Nine invalid-invitation/provider-boundary cases failed before validation; targeted unit files now 29/29. Real PostgreSQL replacement and failed-delivery revocation pass.
- Full unit suite: 313/313; lint/typecheck pass. First sandbox run could not open HTTP listeners; permitted rerun passed. Existing ListingLifecycleJob fixture startup error still logged despite passing assertions.
- Remote fetched: dev unchanged, origin/main already ancestor of HEAD. Production workflow only deploys pushes to main; no production deployment requested.
- Final review: no critical/important findings. Reviewer confirmed pagination ordering, authorization, pre-provider validation and cancellation fencing.
- Final: minor (deferred): add a dedicated STAFF_INVITED cancellation test where the processing token is replaced during invitation lookup. Existing generic delivery fencing is tested; the new cancellation fence was reviewed as correct, but this specific interleaving lacks its own test.
- Final: Ruling: provider receipt and full PostGIS compatibility remain deployment gates, not claims established by local tests. Cost if wrong: delivery or deployment failure; verify before production rollout.
- Final: Ruling: revocation can race the last pre-send read/provider handoff; do not attempt a cross-system transaction or claim recall. Acceptance still enforces revocation. Cost: an already-in-flight email can contain an unusable link.
- Final: Ruling: Tigrinya key parity is checked, linguistic quality is not certified. Cost: translation confusion until native review.
- Final: Ruling: earlier UX work retains its prior review/tests; this final review primarily checks the two follow-ups and integration context, not whole-product acceptance. Cost: unrelated release blockers listed in the user-journey plan remain outside this push's verification claim.
- Final suite/build and remote SHA checks remain executor responsibilities before completion.
- Full browser run: 20 passed, 1 existing real-data inquiry-to-commission test skipped. Staff pagination/revoke/newest navigation passed in the full run.
- Final verification: `pnpm build` passed all 5 workspace tasks (API/web included); staged diff check passed. No credentials committed. Disposable PostgreSQL server stopped after tests. Commit/push confirmation is recorded in the final handoff because this document is committed before the push.
