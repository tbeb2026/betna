# Authentication, Admin Override, and Media Reliability Design

## Goal

Make failed sign-in attempts actionable without exposing account existence, give an administrator an explicit and auditable way to approve a draft without a verifier, and remove the media upload failure mode that currently appears as a generic HTTP 502.

## Decisions

### Authentication

- Authentication failures remain deliberately generic: the user sees “The email or password is incorrect. Check both and try again.” rather than whether an account exists.
- The API must return a real `401` for `AuthenticationError`; it must not be converted into an internal `500` by the exception filter.
- The email and password fields remain populated after a failed email sign-in so the user can correct and retry without retyping. This is an explicit UX choice for this MVP; the browser still controls the password field and the session is never stored in the server response.

### Admin direct approval

- The normal verifier workflow is unchanged: only `READY_FOR_REVIEW` reports can use the existing approve/reject endpoint and they must satisfy the synced-evidence/checklist gate.
- A separate admin-only `POST /verification/inspections/:id/direct-approve` endpoint is used for exceptional approvals.
- Direct approval is allowed only for a `DRAFT` inspection whose property is still `PENDING_REVIEW` or `PENDING_INSPECTION`. It cannot approve rejected, fraud-review, already approved, published, or otherwise terminal records.
- A non-empty reason (1–4000 characters) is required. The transaction records `INSPECTION_DIRECT_APPROVED` with the reason, actor, and property ID, marks the inspection `APPROVED`, verifies the property for one year from the inspection timestamp, and keeps the audit event in the same transaction as the state change.
- The owner receives the same in-app/email/WhatsApp approval notification with an explicit direct-approval message key. The action is visible only to admins in the review queue and is never presented as a verifier assignment.

### Media upload reliability

- The current BFF catches all upstream fetch exceptions and labels them “media service unavailable,” hiding whether the web-to-API proxy failed. The proxy will use a safe upstream request header set (no hop-by-hop/content-length forwarding), retry once against the configured public API origin when the private origin is unreachable, and return a clear service-unavailable response only after both origins fail.
- The browser upload flow remains direct-to-storage and keeps all existing type, size, signed-URL, malware-scan, and public/private prefix checks. No security boundary is disabled and no upload size limit is increased.
- Upload errors from the API/storage boundary keep their safe server message when available; network failures are presented as “Betna could not reach the upload service. Try again in a moment.” and the selected files stay in the queue for retry.

## Acceptance criteria

1. An invalid password returns HTTP 401, renders the actionable generic credential message, and preserves both entered fields.
2. A non-admin cannot call direct approval; an admin cannot direct-approve a non-draft or a property in a terminal/fraud state; a valid direct approval is atomic and audited with a required reason.
3. The BFF does not forward hop-by-hop headers, falls back from an unreachable private API origin to the public origin, and returns a stable 503 message only when neither is reachable.
4. Existing verifier review, media validation, and public-media access tests remain green.
