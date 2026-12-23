# Demo data

The web app intentionally has no hardcoded listings or default passwords. To create a realistic demo, run the explicit seed command against the database you intend to demo:

```bash
DEMO_OWNER_EMAIL=owner@example.test \
DEMO_OWNER_PASSWORD='choose-a-unique-12-character-password' \
DEMO_ADMIN_EMAIL=admin@example.test \
DEMO_ADMIN_PASSWORD='choose-another-12-character-password' \
pnpm --filter @betna/api prisma:seed:demo
```

The command is idempotent. It creates or updates one verified owner, one admin assigned to Nairobi and Kampala, and two published listings (`demo-kilimani-courtyard` and `demo-kololo-garden-suite`) with short-stay and long-term offerings. Passwords are hashed before storage and are never printed.

This command is deliberately not part of migrations or normal deployment. Use a secret manager or a one-time shell environment on the server; do not commit the values or put them in the web app environment. After seeding, open `/en/search` as a guest and use the real sign-in page for the seeded owner/admin accounts.
