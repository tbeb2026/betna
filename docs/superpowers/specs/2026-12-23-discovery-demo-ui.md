# Discovery and Demo Data Design

## Goal

Make the guest discovery flow feel like a usable product: guests can search verified places without signing in, understand protected-location behavior, open a listing, and begin an inquiry. Demo data must be real database records created by an explicit, idempotent seed command rather than hardcoded cards or credentials in the web app.

## Decisions

- Keep the existing server-rendered, API-backed search flow. The UI must render whatever the public properties endpoint returns.
- Treat discovery as the primary guest experience. Sign-in and owner actions remain available in the header, but do not block browsing.
- Use a compact responsive filter panel with clear field groups, a rental-mode fieldset, and a result grid that works at mobile and desktop widths.
- Preserve approximate public locations and the protected exact-address explanation.
- Add a separate `prisma:seed:demo` command. It requires operator-supplied email/password environment variables, hashes passwords, upserts one owner, one admin, and two published example properties, and never runs automatically during deployment.
- Keep critical-flow seed data unchanged so the existing end-to-end contract (one critical listing) remains deterministic.

## Acceptance criteria

- Search and home pages have styled, responsive filter/card layouts with keyboard-visible controls and no horizontal overflow.
- Cards contain a visible verification badge, protected area, price/mode, and a working detail link; detail pages provide a working return-to-discovery link.
- Search still uses the public API and URL query parameters; no listing data is hardcoded in React components.
- Demo seeding is idempotent, refuses missing credentials, stores only password hashes, and creates real published listings that the public endpoint can return.
