# Betna repository guide

Betna is a TypeScript monorepo for a trust-first property marketplace. The
public web application and the secure business API are separate deployables;
they share contracts and supporting packages.

## Repository map

| Location | Owns | Start here when you need to... |
| --- | --- | --- |
| `apps/web/` | Next.js website, public discovery, and owner/admin/verifier portals | Add a page in `src/app/`, or a user-facing feature in `src/features/`. |
| `apps/api/` | NestJS API, authorization, persistence, and marketplace workflows | Add or change business rules in the relevant `src/<domain>/` module; database schema and migrations live in `prisma/`. |
| `packages/contracts/` | Shared request/response types and domain enums | Change data shared between the web app and API. |
| `packages/ui/` | Reusable UI primitives | Add presentation-only components used in more than one web feature. |
| `packages/config/` | Shared TypeScript/tooling configuration | Adjust workspace-wide developer tooling. |
| `infra/` | Containers, deployment, backup, and operational checks | Change how Betna is built, deployed, or operated. |
| `docs/` | Product and operational documentation | Read current operations/security/provider guidance; design references are in `docs/design/`, historical planning is in `docs/internal/planning/`. |
| `scripts/` | Repository-level automation | Add a task that coordinates multiple apps or packages. |

## Placement rules

- Put a public page or portal route in `apps/web/src/app/`; put its UI and
  interaction logic beside its business feature in `apps/web/src/features/`.
- Put authorization and state transitions in `apps/api`, never only in the
  web app.
- Keep application-specific code inside its app. Move code to `packages/`
  only when it is genuinely shared.
- Keep infrastructure and deployment changes out of application folders.
- Treat `docs/internal/planning/` as historical context, not runtime input.

## Common commands

Run from the repository root:

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

See `README.md` for local setup and the full test/release gates.
