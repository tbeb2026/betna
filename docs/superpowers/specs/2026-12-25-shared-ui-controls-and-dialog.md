# Shared UI Controls and Dialog Design

## Goal

Give Betna one consistent, accessible visual treatment for form controls and confirmation popups, starting with the admin direct-approval workflow.

## Approach

1. **Shared React dialog (chosen):** render one reusable, keyboard-accessible dialog component and use it for admin direct approval. This removes browser-native confirmation UI, supports a required reason, and gives future workflows one extension point.
2. **Page-local dialogs:** rejected because each page would recreate focus, escape, backdrop, and button behavior.
3. **UI library dependency:** rejected for this change because the app already has a global CSS system and adding a library would increase bundle and migration scope.

## Design

- Add `Dialog` and `ConfirmDialog` under `apps/web/src/components/ui`.
- The dialog uses `role="dialog"`, `aria-modal`, labelled/described regions, Escape handling, focus restoration, and a responsive backdrop/card.
- Admin direct approval opens the dialog, keeps the reason in the dialog, disables confirmation until the reason is non-empty, and retains the existing audited API call.
- Global CSS defines shared input, select, textarea, placeholder, hover, focus, disabled, and modal tokens. Existing pages inherit the style without bespoke control rules.
- Existing map/lightbox overlays remain separate because they are content viewers, not confirmations.

## Non-goals

- No change to authorization or direct-approval API semantics.
- No new third-party component library.
- No redesign of page information architecture.
