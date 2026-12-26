# Verification Approval Status Design

## Goal

An administrator must be able to tell whether a direct inspection approval was committed, why it failed when it was not, and how to trace an unexpected server failure.

## Design

The database transaction remains the source of truth for approval. The API returns an explicit result containing the inspection status, property status, and notification enqueue status. Notification delivery is a non-blocking side effect: a failure is reported as deferred and logged, but never converts a committed approval into a false HTTP 500.

Unexpected API failures receive a safe request reference in both structured logs and the JSON response. The web action parser includes that reference in the administrator-facing error without exposing stack traces or secrets.

The verification queue is wrapped in a client component that owns a page-level result banner. Direct approval reports the server-confirmed result before refreshing the queue, so the banner remains visible even though the approved card leaves the review queue.

## Non-goals

- Do not expose private addresses, notification provider errors, or stack traces to administrators.
- Do not bypass the audit record or weaken the ADMIN role guard.
- Do not make notification delivery synchronous with approval.
