# Interaction feedback and media reliability

## Goal

Make interactive controls feel native to Betna, expose actionable errors, and
make listing images reliable from upload through public display.

## Design

- Replace application-owned native selects with one accessible client `Select`
  component. It renders a styled trigger and listbox, supports keyboard and
  pointer selection, and keeps a hidden form value for server actions.
- Centralize safe API error extraction. Known authorization and validation
  messages are shown to the user; internal errors fall back to localized copy.
- Keep the API's direct-approval invariants. The admin sees the returned
  conflict/validation reason and can correct the draft or use the valid state.
- Preserve the signed-storage workflow. Listing uploads are completed only
  after scanning; public projections return signed URLs for clean public media,
  and the UI renders all returned images in the card and gallery.
- Improve form spacing with shared control and field-group rules rather than
  page-specific margins.

## Acceptance criteria

- Every app-owned dropdown opens an in-app listbox, not a browser option popup.
- A failed assign, review, approval, staff, publishing, commission, inquiry, or
  availability action includes a useful server message when it is safe to show.
- Direct approval errors state why the property cannot be approved.
- A clean listing image can be uploaded, completed, scanned, saved, returned in
  a public projection, and displayed in the card/gallery.
- Invalid or unreachable media operations retain a clear retryable message.
