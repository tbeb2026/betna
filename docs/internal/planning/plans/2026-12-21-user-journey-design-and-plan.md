# Betna user journey audit, design, and implementation plan

Status: first UX implementation batch completed locally; release gates remain open.
Branch: dev. Changes are not yet committed, pushed, or deployed.

## Implementation update — 2026-12-22

Implemented guest-first home/listing navigation, role-aware staff links, separate
email/WhatsApp sign-in, sequential code entry with resend/change-number controls,
staged owner registration, role-aware OTP redirects, and session-revoking sign-out.
Inquiry mode now controls both displayed pricing and the submitted offering;
short-stay-only fields are hidden for long-term inquiries. Submission is locked
while pending and safely resets after success. Placeholder contacts were removed,
listing photos are displayed, API requests have bounded timeouts, and discovery
outages no longer masquerade as empty results or missing properties.

Fresh verification:

- `pnpm test`: 282 tests passed across 38 suites (including 37 web tests).
- `pnpm lint`, `pnpm typecheck`, and `git diff --check`: passed.
- `pnpm --filter @betna/web build`: passed.
- API E2E: 15 tests passed across four suites.
- Browser suite with public fixtures and installed Chrome: 15 passed, one skipped.
  The skipped inquiry-to-commission flow requires a seeded API and role sessions.
- `pnpm test:db`: both seed and currency-integrity suites failed before running
  tests because DATABASE_URL is missing. An isolated test database is required.

Browser public fixtures exercise the UI, not real persistence or provider delivery.
The passing unit run still emits a ListingLifecycleJob startup error from a test
dependency missing `expireVerification`; that diagnostic is not resolved here.
No extra Git worktrees exist; the only checkout is `/data/proj/betna` on `dev`.

Not release-ready yet: real database/provider end-to-end checks, the complete
portal action audit, media approval/publication enforcement, renewal reminders,
password recovery, country-specific contact/business-hour configuration,
translation approval controls, and long-term lease-duration capture remain open.
Native Tigrinya review and post-deployment verification are also outstanding.
Do not interpret the first batch or passing UI tests as a bug-free certification.

## Objective

Turn the existing marketplace into a coherent experience for guests, owners,
verifiers, and administrators. Guests must browse properties and inquire without
an account. Forms must expose only relevant inputs in the right sequence. A
button is complete only when its real operation, feedback, and failure path work.

## Evidence and limits

Inspected public navigation, locale middleware, sign-in actions and forms,
onboarding, API auth routes, session guards, API client/BFF, property discovery,
property detail, contact actions, inquiry form and API offering validation,
owner inquiry controls, portal landing pages, translation queue, and existing
browser tests. The supplied screenshot matches the source sign-in form.

This is not a claim that all deployed buttons were tested. Read-only checks of
https://betna.tibeblearning.com/en returned HTTP 200 without a login redirect;
/api/health reported healthy web/API connectivity. A request to /en/search timed
out after 25 seconds, so live search remains unverified. No production accounts,
codes, or inquiries were created. Source middleware handles localization and
does not force public visitors to sign in.
The homepage's primary action leads to the protected owner portal, and guest
navigation exposes protected owner/verifier/admin destinations. These explain
avoidable routes to login but do not prove a deployment-level root redirect.

## Original audit findings (implementation status above)

| Priority | Finding | Source | User consequence |
| --- | --- | --- | --- |
| P1 | Home prioritizes owner access and has no listing feed; guest header lacks a direct search link and shows staff portals | `apps/web/src/app/[locale]/page.tsx`, `layout.tsx` | Visitors are steered toward sign-in instead of discovery. |
| P1 | Email and WhatsApp forms coexist; phone is entered twice; code form appears before requesting a code | `apps/web/src/app/[locale]/sign-in/auth-form.tsx` | Confusing sequence, repeated input, no clear progress. |
| P1 | WhatsApp verification always redirects to owner, unlike password sign-in which checks roles | `apps/web/src/app/[locale]/sign-in/actions.ts` | Staff take an incorrect intermediate route; destination logic differs by sign-in method. |
| P1 | Rental display and inquiry each hold independent mode state; inquiry offering ID remains the first offering | `features/search/property-offerings.tsx`, `features/inquiries/guest-inquiry-form.tsx`, property detail page | Selecting another mode can submit an incompatible offering; API `resolveOffering` rejects it. |
| P1 | Inquiry resets through `event.currentTarget` after asynchronous work | `features/inquiries/guest-inquiry-form.tsx` | React currentTarget is not retained after the event callback; a successful request can be followed by a client error. Reproduce in browser and retain the form reference before awaiting. |
| P1 | Inquiry submit has no busy guard or disabled state | `features/inquiries/guest-inquiry-form.tsx` | Repeat clicks can create repeated requests; rate limits do not substitute for submission control. |
| P1 | Public contact defaults are a sample phone and `inquiries@betna.example` | property detail page and `features/inquiries/contact-buttons.tsx` | A visible contact action may lead to a placeholder recipient. |
| P1 | Search failures become empty arrays and property failures become null | `features/search/data.ts` | An outage looks like no inventory or a missing property. |
| P2 | Onboarding presents all verification inputs at once and final submission bypasses browser validation | `sign-in/onboarding-form.tsx` | Users see codes before delivery and only discover invalid inputs after submitting. API validation still applies. |
| P2 | No sign-out control or password recovery UI found in the inspected web source | web auth/navigation search | Account lifecycle is incomplete; API session revocation exists but has no web action. |
| P2 | Property details do not render a photo gallery even though public media is available | property detail page | Visitors cannot adequately inspect the listing before contacting anyone. |
| P2 | Inquiry fields are identical for short stay and long term; lease-duration input is absent | inquiry form and shared inquiry contract | Questions do not match the selected rental purpose. |
| P2 | Translation queue displays awaiting-approval rows without editing/approval actions | admin translations page | Staff cannot complete that workflow from its page. |
| P2 | Existing inquiry browser test replaces the API response with a success fixture; auth test requires all code inputs visible immediately | `apps/web/e2e/guest-inquiry.spec.ts`, `auth-onboarding.spec.ts` | Green tests do not establish real delivery or a logical interaction sequence. |

Earlier release findings (published-media review, renewal reminders, business
hours, map discovery, and search scaling) remain separate open items. This audit
does not mark those resolved or replace their verification requirements.

## Design choice

Use the existing Next.js/NestJS structure and change complete journeys in small,
testable increments. A cosmetic-only pass would leave state and integration
errors unresolved. A full rewrite would unnecessarily expand the work. Preserve
the existing rules for verified listings, private addresses, and role access.

### Guest discovery

- `/` selects the locale and opens a public home with a useful search entry and
  published listing cards. Direct search/property URLs also work without cookies.
- Guest navigation: Browse properties, List your property, Sign in, language.
  Staff portal links belong in an authenticated account menu according to roles.
- Search by country/city, category, and available rental mode. Show currency and
  nightly/monthly units consistently. Preserve selection through property view
  and back navigation. Provide reset filters and paginated results.
- Distinguish loading, genuine empty results, unavailable listings, and service
  errors. Offer retry on transient failure; do not turn an outage into a 404.
- Property details show approved photos, relevant facts, prices, verification
  information, approximate location, and account-free inquiry/contact actions.

### Sign-in

Show a clear Email / WhatsApp method selector and a visible Browse properties
exit. Only the selected method's inputs render.

Email: email + password -> submitting -> role-appropriate destination or a
localized error with the email retained. Provide show-password and accessible
labels. Recovery must be implemented with a real backend workflow before its
link is exposed; do not add a dead link.

WhatsApp: number -> requesting -> code entry -> verifying -> destination.
Advance only after an accepted request. Code entry identifies the chosen number
without asking for it again. Include Change number, resend with server-aligned
cooldown, expiry guidance, one-time-code autofill, and pending/error feedback.
Changing number invalidates the UI's previous challenge state. Errors keep the
user on the correct step. Disable duplicate submissions. Request accepted does
not guarantee provider delivery: wording and delivery failures must be honest.

Use structured action results (status, field errors, request metadata) rather
than parsing translated message strings to decide which screen to show. Use one
shared role destination resolver for both methods. If a return destination is
added, accept only allowed local paths and re-check role access server-side.

### Owner registration

Account details -> email verification -> phone verification -> authorization
confirmation -> account creation. Keep the current requirement for both verified
channels, but show one verification step at a time. Retain entered details on
recoverable errors and support back/edit actions. Avoid persisting passwords or
codes in browser storage. Clearly distinguish collecting a code from verifying
it. The current phone verification endpoint signs in existing users, so do not
reuse it to claim a new owner's phone is verified. Add an appropriate onboarding
confirmation contract or complete verification at account creation with honest
step labels. Final creation must validate all required evidence on the server.

### Inquiry and contact

Use one selected offering as the source of truth for displayed mode, price,
offering ID, and inquiry fields. Only offer modes actually supported by a listing.
Short stay asks for dates and guest count; long term asks for move-in date and
intended lease duration. Align frontend, DTO, shared contract, persistence, and
notifications for any newly captured fields.

Submission: validate -> sending -> confirmed reference and next steps, or a
recoverable error. Retain data on failure, prevent duplicate clicks, and define
retry/idempotency behavior for uncertain network outcomes. Capture the form
reference before asynchronous work. Do not show booking/payment success: this
is an inquiry. Real contact details must come from country configuration; missing
configuration should give a useful alternative, never a sample recipient.

### Portal actions and account lifecycle

Inventory owner property save/submit/media/calendar/inquiry actions, verifier
draft/upload/submit/retry, admin assignment/review/publish/translation/location
release/commission actions, and sign-out. Check each against the current state,
API authorization, loading/validation/errors, and refreshed result. Hide invalid
actions or explain why they are disabled. Confirm consequential operations where
needed. On sign-out revoke the session, clear the cookie, and return to browsing.

## Implementation sequence and acceptance gates

1. **Reproduce the entry problem and establish guest coverage.** Record deployed
   root redirect chain and release revision without a session. Inspect proxy
   configuration if live behavior differs from source. Add tests covering root,
   home, search, property details, and inquiry access without authentication.
   Protected owner/verifier/admin routes must remain protected.
2. **Ship public discovery and navigation.** Update home/layout, search/data
   states, property presentation, and English/Tigrinya copy. Test desktop and
   mobile, empty inventory, API failure, direct deep links, and browser back.
3. **Implement sequential authentication and registration.** Update auth forms,
   server actions, destination resolver, labels and necessary API contracts.
   Test switching methods, successful send, delivery/request failure, wrong or
   expired codes, resend, changed number, keyboard focus, registration recovery,
   and each role's destination. Add real sign-out coverage.
4. **Repair the inquiry/contact journey.** Share offering selection across price
   and form, adapt mode-specific data, fix asynchronous reset, add pending and
   retry handling, and remove placeholder contact targets. Verify a real API
   inquiry is persisted and generates the expected notification work. Test both
   modes, unavailable offerings, duplicate clicks, failed delivery, and errors.
5. **Complete portal action audit and fixes.** Record each control's route,
   request, prerequisites, success result, failure result, and regression test.
   Start with blocked business workflows and incomplete translation actions.
   Reassess earlier release blockers before declaring production readiness.
6. **Validate the release.** Run relevant unit/API tests, typecheck, lint, build,
   browser flows at phone/desktop widths, and DB integration on isolated data.
   Browser fixtures can cover UI edge cases but do not replace real API checks.
   Verify provider delivery only using designated test recipients and approved
   staging configuration. Record deployment smoke results before release.

## Definition of done

- A fresh visitor can discover a published property and receive an inquiry
  reference without creating an account.
- Login exposes one method at a time; codes are requested before code entry.
- Account registration has clear progress and server-verified completion.
- Displayed offering and inquiry payload agree in every supported mode.
- Every audited visible action has a working success path and understandable
  failure feedback; no placeholder contact details or dead controls ship.
- Role protections, private evidence/address restrictions, and approval rules
  remain enforced by the API.
- English and Tigrinya flows work on mobile and desktop with keyboard access.
- Results distinguish source-confirmed behavior, locally tested behavior, and
  production/provider behavior still awaiting verification.
