# Repository navigation design

## Intent

Make the Betna monorepo easy for a new contributor to navigate without
changing the application's deployment or runtime architecture.

## Goals

- Keep deployable applications in `apps/`, shared code in `packages/`, and
  operational assets in `infra/`.
- Provide one concise root-level map of responsibilities and common change
  locations.
- Put design references and historical internal plans under clear `docs/`
  categories.
- Retire the obsolete linked feature worktree and use `dev` as the shared
  development branch created from `main`.

## Non-goals

- No runtime behavior, import structure, deployment configuration, or API
  contract changes.
- No rewrite of the domain-oriented API or feature-oriented web layout.

## Approach

Keep the existing monorepo boundaries because they match the deployed
architecture. Add `ARCHITECTURE.md` as the contributor entry point, move the
standalone HTML design reference to `docs/design/`, and group completed
internal planning documents under `docs/internal/planning/`. Update plan links
that reference the moved MVP specification. Remove the known linked worktree
and its fully merged feature branch, then create `dev` from `main`.
