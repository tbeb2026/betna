# Discovery and Demo UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repair the guest discovery UI and add an explicit, safe seed path for interactive demo accounts and listings.

**Architecture:** Keep server-rendered Next.js pages and the existing public-properties API as the single source of listing truth. Add presentation CSS and small semantic markup improvements in the web app, then add an idempotent Prisma seed script that is opt-in and credential-driven.

**Tech Stack:** Next.js/React, TypeScript, CSS, Prisma, PostgreSQL, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-discovery-demo-ui.md`

## Global Constraints

- Guests must be able to browse published listings without authentication.
- Listing content must come from the public API; do not hardcode cards in React.
- Exact addresses remain private until the existing managed-release workflow allows them.
- Demo credentials are supplied through environment variables and are never committed.
- Existing critical-flow seed and E2E expectations must remain deterministic.

## Review Focus

- Empty API response: show a useful empty state without breaking layout (search page test).
- Query filters: preserve URL values and rental mode semantics (public-search E2E).
- Long titles/descriptions and narrow viewports: prevent overflow (responsive CSS review).
- Missing media: retain an accessible card placeholder (property card test/review).
- Re-running demo seed: update, rather than duplicate, users/listings (seed integration test where database is available).

### Task 1: Discovery presentation

**Files:**

- Modify: `apps/web/src/app/globals.css`
- Modify: `apps/web/src/app/[locale]/(public)/search/page.tsx`
- Modify: `apps/web/src/app/[locale]/page.tsx`
- Modify: `apps/web/src/app/[locale]/(public)/property/[slug]/page.tsx`
- Modify: `apps/web/src/features/search/property-card.tsx`

- [ ] Add responsive search, result-grid, card, detail, and navigation styles using existing design tokens.
- [ ] Add result context and semantic headings without changing API or URL behavior.
- [ ] Move detail media sizing into CSS and keep alt text/links accessible.
- [ ] Run web typecheck/lint and public-search E2E.

### Task 2: Interactive demo data

**Files:**

- Create: `apps/api/prisma/seed-demo.ts`
- Modify: `apps/api/package.json`
- Create: `docs/demo-data.md`

- [ ] Require `DEMO_OWNER_EMAIL`, `DEMO_OWNER_PASSWORD`, `DEMO_ADMIN_EMAIL`, and `DEMO_ADMIN_PASSWORD`.
- [ ] Seed launch geography, upsert verified owner/admin roles, and create two published listings with offerings.
- [ ] Hash passwords and make every write idempotent by stable email/slug.
- [ ] Add an explicit package script and operator runbook; never invoke it from normal migrations/deploys.
- [ ] Run API typecheck/lint and the seed’s unit/integration check where database access is available.

### Task 3: Verification

- [ ] Run focused web tests first, then the repository typecheck/build/lint commands.
- [ ] Use the browser against the deployed page to verify guest discovery, filter submission, card detail navigation, and the no-listing state.
- [ ] Review the diff for hardcoded credentials, hardcoded listing cards, unsafe address exposure, and mobile overflow.
