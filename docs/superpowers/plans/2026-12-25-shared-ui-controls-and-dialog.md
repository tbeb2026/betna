# Shared UI Controls and Dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Standardize Betna form controls and replace the admin native confirmation popup with a reusable accessible dialog.

**Architecture:** Keep the existing global CSS design system and add a small `apps/web/src/components/ui` layer. The dialog owns interaction/accessibility behavior; page features own copy and API actions.

**Tech Stack:** Next.js 15, React 19, TypeScript, Vitest, Playwright, global CSS.

**Spec:** `docs/superpowers/specs/2026-12-25-shared-ui-controls-and-dialog.md`

## Global Constraints

- Do not add a UI framework dependency.
- Preserve the direct-approval API contract and audit behavior.
- All new controls must retain visible keyboard focus and work at mobile widths.
- Do not use browser-native `window.confirm`, `alert`, or `prompt` for application workflows.

## Review Focus

- Empty or whitespace-only approval reason: confirmation must stay disabled and no request may be sent; test the pure submit guard.
- Escape/backdrop close: dialog must close without approving; verify with the admin browser flow.
- Focus restoration: focus returns to the button that opened the dialog; verify through the shared component behavior review.
- Long placeholder/copy: controls must not overflow at narrow widths; verify with responsive CSS and type/build checks.
- Disabled/busy state: dialog buttons and form controls must not submit twice; verify existing action state plus the new guard.

### Task 1: Dialog submit guard

**Files:**
- Modify: `apps/web/src/features/verification/admin-review-actions.test.ts`
- Modify: `apps/web/src/features/verification/admin-review-actions.tsx`

**Interfaces:**
- Produces `canSubmitDirectApproval(reason: string, busy: boolean): boolean` for the component and tests.

- [ ] Write the failing tests for non-empty trimmed reason, whitespace-only reason, busy state, and non-draft status.
- [ ] Run the focused Vitest file and confirm the new guard tests fail because the helper does not exist.
- [ ] Implement the smallest pure guard and use it for the direct approval trigger.
- [ ] Run the focused Vitest file and confirm it passes.

### Task 2: Shared dialog component

**Files:**
- Create: `apps/web/src/components/ui/dialog.tsx`
- Modify: `apps/web/src/app/globals.css`

**Interfaces:**
- `Dialog` accepts `open`, `title`, `description`, `onClose`, `children`, and optional `initialFocusRef`.
- `ConfirmDialog` accepts the dialog props plus confirm/cancel labels, busy state, and confirm callback.

- [ ] Add the shared dialog implementation with Escape handling, backdrop close, focus handoff/restoration, and semantic labels.
- [ ] Add shared modal CSS, placeholder rules, and unified input/select/textarea states.
- [ ] Run lint and typecheck for the new component and stylesheet.

### Task 3: Admin workflow integration

**Files:**
- Modify: `apps/web/src/features/verification/admin-review-actions.tsx`
- Modify: `apps/web/src/i18n/messages/en.json`
- Modify: `apps/web/src/i18n/messages/ti.json`
- Modify: `apps/web/e2e/staff-access.spec.ts`

- [ ] Replace `window.confirm` and inline reason textarea with `ConfirmDialog`.
- [ ] Add translated title, explanation, action labels, and required-reason copy.
- [ ] Add the browser regression covering opening the dialog, reason validation, and canceling without an approval request.
- [ ] Run the focused browser test.

### Task 4: Verification and handoff

- [ ] Run `pnpm test`, `pnpm lint`, `pnpm typecheck`, and `pnpm --filter @betna/web build`.
- [ ] Review the changed TSX against React best practices: stable hooks, no nested component definitions, accessible labels, and no unnecessary effects.
- [ ] Commit the changes and push `dev`, then report the updated PR/check status without merging.
