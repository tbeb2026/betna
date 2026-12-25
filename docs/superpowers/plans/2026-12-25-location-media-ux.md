# Location, media upload, and discovery UX

## Goal

Make property listing creation understandable to non-technical owners, repair the photo upload flow that currently surfaces HTTP 500 as an opaque failure, and give guests a polished image-first discovery experience without weakening location privacy.

## Design

- Keep the existing latitude/longitude payload for compatibility, but replace manual coordinate entry with a Leaflet/OpenStreetMap click-to-pin component. The public pin and private exact pin remain separate; the exact address and exact coordinates are never sent to the public projection.
- Keep native HTML selects for accessibility and mobile behavior, and apply one shared visual treatment to every select in the web app.
- Keep direct-to-object-storage uploads. Add an accessible multi-file dropzone with image previews, remove-before-upload, per-file status, retry, and upstream error details. A new property saves as a draft first; the media uploader appears once a property ID exists.
- Add a shared public property gallery with a cover image, thumbnail strip, keyboard navigation, lightbox, image count, fallback state, and reduced-motion support.
- Preserve existing API/media schema and public projection unless tests demonstrate a server defect. Improve upload error handling so API error bodies are not discarded, and make completion failures actionable.

## Test-first tasks

1. Add API/service regression coverage for upload target and completion errors, including storage scan/variant failures and cleanup of pending media rows where appropriate.
2. Add web unit/component coverage for location coordinate serialization, upload response parsing/status retention, and gallery keyboard/selection behavior.
3. Add browser coverage for draft-first property creation, multi-image selection/upload, an HTTP 500 response with a useful message, and guest gallery interaction.
4. Implement the shared select styling, location picker, uploader, gallery, and any smallest necessary API/BFF fix.
5. Run focused API/web tests, typecheck, lint, and the relevant Playwright flows; then inspect the diff for unrelated changes.

## Acceptance criteria

- An owner can select a location on a map without knowing latitude/longitude.
- Public and private location values remain distinct and the public page never exposes the private address/pin.
- Every web select uses the same modern style.
- Multiple images can be staged, previewed, uploaded, retried, scanned, and reported individually.
- A failed upload displays the actual safe server message and preserves the selected files.
- Guest cards show a cover/fallback and image count; detail pages support an accessible animated gallery.
- Existing auth, listing, verification, and demo-data behavior remains passing.
