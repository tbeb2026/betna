# Administrator and staff access

There are no shared/default admin credentials. The first administrator is
provisioned by a trusted deployment operator, not through public registration.
Public registration remains owner-only. Supported staff roles are ADMIN and
VERIFIER; there is no Manager role.

## Initial deployment

1. Deploy the API/web changes and apply migrations with
   `pnpm --filter @betna/api exec prisma migrate deploy` against the intended
   database. Test the migration on an isolated database first.
2. Inject `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` into the operator
   command's environment using the deployment secret manager. Use an address you
   control and a unique, password-manager-generated password of 16–200 characters.
   Do not commit them, paste them into chat, or place them in command arguments.
3. In a built checkout, run `pnpm --filter @betna/api admin:bootstrap` with its
   DATABASE_URL (build first using `pnpm --filter @betna/api build`). In the
   distroless production API image, run `/nodejs/bin/node dist/prisma/bootstrap-admin.js`
   as a one-off command instead: the image has Node but not pnpm/tsx/a shell.
   The command creates the admin, role, audit
   record and one-time marker atomically. It never resets existing credentials
   or promotes an existing account. Concurrent commands serialize in PostgreSQL.
4. Remove the two bootstrap secrets from the command environment after success.
5. Open `/en/sign-in` (or `/ti/sign-in`) and use those credentials. Change the
   temporary password when prompted, then sign in again with the new password.

Until the password is changed, the API permits only session inspection,
password change and sign-out. Changing a password revokes all existing sessions.
Sessions also carry a credential version: an older-password login that finishes
after rotation cannot regain access by creating a late session.
Repeated bootstrap runs skip when an admin or completion marker exists, including
when an existing administrator is suspended. Bootstrap is not account recovery.

## Invitations

Set `PUBLIC_WEB_URL` to the canonical HTTPS app origin, e.g.
`https://betna.tibeblearning.com`. Configure the existing production email provider
(`EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`). Local log-mode delivery
does not prove receipt. The API's notification worker sends queued mail every
30 seconds and retries failures. “Queued” in the UI does not mean “delivered”.

Admins open **Staff access** in their portal, enter an email and select:

- **Verifier:** access to verification work in explicitly selected territories.
- **Admin:** full administrative access, including inviting staff. Grant sparingly.

The recipient follows the 24-hour invitation link, enters their name and chooses
a password (12–200 characters), then uses normal email/password sign-in.
Invitation acceptance verifies possession of the invited email and does not
accept role or territory fields from the recipient. It cannot modify an existing
account. Newly invited staff have no verified phone, so use email/password;
phone enrollment is outside this change.

An admin can revoke pending links. To resend, invite the same email again; older
links are revoked. Expired, revoked, accepted, or no-longer-authorized-inviter
links cannot create accounts. Existing staff role changes/removal are not exposed
by this invitation screen; existing user suspension/role enforcement remains in
the API's session validation.

Invitations are shown 100 per page. Use **Older invitations** to reach older
records (including pending links you can revoke), or **Newest invitations** to
return to the start. Stable cursor ordering prevents new invitations from
shifting the older pages. The API returns `{ items, nextCursor }` and accepts
an optional `cursor` UUID; deploy the API and web updates together.

Before handing a staff email to the provider, the worker checks that the
invitation is still pending, unexpired, addressed to the invited email, and
issued by a currently authorized administrator. Invalid messages become
`CANCELLED` and are not retried. This also applies to failed-delivery retries.
Database lookup failures defer delivery rather than sending unchecked links.
An email already handed to the provider cannot be recalled; revoking its
invitation still prevents account creation.

Tokens are random, stored hashed in invitation records, and passed in URL
fragments (not HTTP URL/query logs). The durable email queue necessarily holds the
link in its message body until your retention process removes it; restrict access
to notification data and backups. Do not log email bodies. No credentials or
invitation tokens are included in audit metadata or admin API responses.

## Verification limits

The original implementation passed unit/API/browser tests, lint, typecheck and
API/web builds. See the dated invitation follow-up plan for the latest run counts.
A disposable
PostgreSQL test executed the staff migration and identity/notification migration
dependencies, concurrent bootstrap, single-use acceptance, password/session
rotation, territory assignment, revoked-link rejection, tied-timestamp
pagination with inter-page insertion, and queued/retried email cancellation. It is not a full
PostGIS migration or production-provider test.

To repeat the focused database test, install the PostgreSQL `psql` client, create
a disposable local database named `betna_staff_test`, set
`STAFF_TEST_DATABASE_URL`, and run `pnpm --filter @betna/api test:staff-db`.
The test creates and removes only its own randomly named schema and refuses
non-loopback hosts or database names outside the `betna_staff_test` prefix.

Real email delivery, the complete PostGIS migration chain and live deployment
remain unverified. This checkout does not create a live administrator or apply
production migrations. The unit suite still emits the pre-existing
ListingLifecycleJob test-fixture startup error despite passing assertions.

Independent review found a password-rotation race, now covered by a failing-then-
passing regression and credential-version enforcement. The follow-up addresses
the two minor findings: missing invitation pagination and delivery of invalid
queued invitation links (subject to the provider handoff limitation above).
