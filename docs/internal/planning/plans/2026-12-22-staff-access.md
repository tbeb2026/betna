# Staff access implementation plan

> **For agentic workers:** Use superpowers:executing-plans task by task.

**Goal:** Provision the first administrator securely and invite Admin/Verifier staff through normal sign-in.
**Architecture:** Explicit deployment bootstrap command, persisted first-login password-change requirement, expiring invitations and transactional email outbox. Existing role/territory guards remain authoritative.
**Tech Stack:** NestJS, Prisma/PostgreSQL, Next.js, Vitest, Playwright.
**Spec:** User-approved design in this document: no Manager role, initial credentials in deployment secrets, first-login password change, admin-only invitations, single-use 24-hour links, existing normal login.

## Global constraints

- Work in existing dev checkout; no worktrees or changes to main.
- Preserve existing uncommitted UX work. No live database writes or deployments.
- No hard-coded credentials, public bootstrap endpoint, account takeover through invitation, or credentials in logs.
- Verifier invitations require valid territories; Admin invitations grant full access explicitly.
- Initial admin password: 16–200 characters; staff/new passwords: 12–200. Password changes revoke all sessions.
- Invite links carry tokens in URL fragments; acceptance is POST-only. Expiry: 24 hours; acceptance/revocation transactional.

## Review focus

Concurrent bootstrap and invitation acceptance; existing accounts with case-variant emails; bootstrap-password sessions calling APIs directly; delivery failures and revoked invitations; verifier access outside assigned territories.

### Task 1: Bootstrap and mandatory password change

Files: Prisma schema/migration, auth/bootstrap-admin.ts, scripts/bootstrap-admin.ts, auth service/session/guards/controller and tests.
Interface: bootstrapAdmin(prisma, env) returns created/skipped; session/user expose mustChangePassword; POST /auth/password/change accepts currentPassword/newPassword, revokes sessions.
- [x] Write failing tests for one-time creation, no overwrite/promotion, missing/weak secrets, mandatory-change route blocking, password update/revocation.
- [x] Run targeted Vitest tests (expect failure), implement, regenerate Prisma, rerun (expect pass).

### Task 2: Staff invitations

Files: auth/staff-invitations.service.ts, controller, module, tests; Prisma invitation/outbox schema.
Interface: GET/POST /admin/staff/invitations; POST /admin/staff/invitations/:id/revoke; GET /admin/staff/territories; POST /auth/staff/accept-invitation.
- [x] Write failing tests for authorization, role/territory validation, existing accounts, expiry/replay/revoke, atomic acceptance, outbox/audit.
- [x] Implement transactional persistence and queued email; run tests (expect pass).

### Task 3: Staff UI and verification

Files: web admin/staff, sign-in/change-password, sign-in/invitation, auth actions/session, locale messages, browser fixtures/tests; .env.example and operations docs.
- [x] Write browser coverage for mandatory change, admin invitation, verifier restrictions, and acceptance before implementation; verify failing then passing.
- [x] Implement localized forms, pending/errors/success, navigation and role-safe redirects.
- [x] Run full unit/API/browser suites, lint, typecheck, builds and Prisma validation. Record missing database/provider verification honestly.
- [x] Fresh independent review; address important findings with regression tests.

## Execution record

Approved direction: user requested implementation and removed Manager scope. Executing inline.
Bootstrap is an explicit deployment command, not automatic startup: avoids surprise privileged-account creation and reset on restarts.
No credentials are being chosen or deployed in this checkout; operator must supply secrets.

Task 1: complete locally — 11 bootstrap/password tests pass, including a RED→GREEN
regression for late old-password session creation after rotation. Credential
versions now prevent that race, including logins finishing after session revocation.
Task 2: complete locally — eight invitation tests and three real HTTP authorization/
validation tests pass. Real PostgreSQL migration/acceptance/bootstrap checks pass.
Task 3: implemented — full browser suite 19 passed, one skipped; unit suite 301
passed; API suite 18 passed; lint/typecheck and API/web build passed.
Full PostGIS migration/provider/deployment checks are still gates before release.
Prisma schema validation passed using the disposable local database URL. The
focused database test passed again with late-session credential-version rejection.
Independent reviewer completed after a transient usage-limit interruption.
Deferred minors: latest 100 invitations lack pagination; obsolete queued invitation
emails may still arrive (their links are rejected). No production changes made.
