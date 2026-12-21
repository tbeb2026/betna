# Repository Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the repository self-explanatory while retaining its existing application architecture.

**Architecture:** Preserve the existing `apps`, `packages`, `infra`, `docs`, and `scripts` ownership boundaries. Add an architecture map and move non-runtime reference material into explicit documentation categories.

**Tech Stack:** TypeScript monorepo, Markdown documentation, Git.

**Spec:** `docs/internal/planning/specs/2026-12-21-repository-navigation-design.md`

## Global Constraints

- Do not change product behavior, APIs, imports, Docker configuration, or deployment paths.
- Preserve historical plan-to-spec links when documentation is moved.
- Keep `main` at its current commit; create `dev` from it for changes.

## Review Focus

- Moved documentation links must resolve to the new MVP specification path.
- Application, package, infrastructure, and script locations must remain unchanged.
- The removed worktree must not leave stale Git metadata or a feature branch.
- The new guide must identify where a contributor should make common changes.
- The active checkout must remain clean after all verification.

### Task 1: Establish the development branch and remove obsolete worktree

**Files:**
- Delete: linked worktree `.worktrees/betna-mvp/`

- [ ] Remove the known linked worktree, including its user-authorized uncommitted planning files.
- [ ] Delete its fully merged `feat/betna-mvp` branch and prune stale worktree metadata.
- [ ] Create and switch to `dev` from the unchanged `main` tip.
- [ ] Verify `git worktree list` has only the active checkout and `dev` points to `main`.

### Task 2: Categorize documentation and add contributor map

**Files:**
- Create: `ARCHITECTURE.md`
- Move: `Betna_Redesigned.html` to `docs/design/Betna_Redesigned.html`
- Move: legacy planning documents into `docs/internal/planning/`
- Modify: moved historical plans that link to the moved MVP specification

- [ ] Move non-runtime design and historical planning material to their explicit documentation locations.
- [ ] Update links in historical plans to `docs/internal/planning/specs/2026-11-06-betna-mvp-design.md`.
- [ ] Add `ARCHITECTURE.md` with the repository map and common contributor destinations.
- [ ] Verify no tracked file references the old documentation locations.

### Task 3: Verify navigation cleanup

**Files:**
- Verify: repository tree and Git status

- [ ] Run `git diff --check`.
- [ ] Run `pnpm lint` to confirm documentation moves did not disturb tooling.
- [ ] Confirm `main` remains at its original SHA and the active `dev` branch is clean.
