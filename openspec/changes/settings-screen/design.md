# Design

## Context

See proposal.md for why. The server half is built: `GET`/`POST /api/device/session` and the admin overview list each name's `colour` (one of twelve ids or null), and `PATCH /api/me` renames and recolours the device's own name, answering the full registered state. The web side today draws colours from a name's place in a list of four (`colourSlot`, `--editor-N`, classes `p0` to `p3`), keeps the session in `SessionProvider` state, and puts the dark mode toggle in `PageShell` and a switch in the phone's `DeviceAccount` strip.

The boards in `.scratch/settings-design/` (desktop, phone, tablet) are the source of truth for the look. They share a design system with this codebase (same token names), so their markup and values translate directly.

## Goals / Non-Goals

**Goals:**
- Match the boards for the Settings screen, dialog, account menu and tab.
- One stored colour per person drives every badge, mark, chip, dot and band.
- Changes from Settings show everywhere at once, with no reload.

**Non-Goals:**
- Any server change (the server half is done).
- Changing the admin page's own layout, or a Settings entry on the phone admin page.

## Decisions

1. **The session can be replaced.** `Session` gains `update(state)`; `SessionProvider` sets its state from the `PATCH /api/me` answer. Alternative: call `refresh` after a save; rejected because the answer already holds the new state and a refresh adds a round trip and a flash.
2. **API client.** `updateOwnProfile({ name?, colour? })` in `api/client.ts` returns the registered state. A 409 `colour_taken` throws an `ApiError` that carries `takenColours`. The mock server gains `PATCH /api/me` with the same rules, kept in step with the server's behaviour.
3. **Colour as a class and a token.** A person's colour becomes the class `person-<id>` (or `person-none`) which sets `--pc` from `--person-<id>`. `ColourClass` becomes `person-<id> | person-none | p-all | p-many`. Twelve tokens come from the board: the first eight reuse the `--cat-N` values the editor tokens used (blue `--cat-4`, purple `--cat-6`, coral `--cat-5`, lime `--cat-7`, pink `--cat-0`, teal `--cat-1`, amber `--cat-2`, green `--cat-3`) and the board's four extra colours (red, indigo, brown, slate) have light and dark values. `--person-none` is the neutral (the muted ink). The contrast tests loop over all of them; a value that fails is adjusted and noted. Alternative: inline `style` colours from a JS map; rejected because the token file is the single place for colour values.
4. **Where the stored colour is looked up.** A helper `colourClassByName` and `colourClassById` in `lib/people.ts` read the session's names; an unlisted name (old log entry) gets the neutral colour, which replaces the old character-hash slot.
5. **Components.** `SettingsPanel` (three sections, used by both containers), `SettingsDialog` (modal with Done, built on the existing `Sheet`/dialog pieces), `SettingsScreen` (phone, route content), `ColourPicker` (bubbles), `NameForm`, `ProfileControl` (header button, replaces the passive `DeviceAccount`; with the account menu for admins) and `AccountMenu` (My Account / Admin, shared by header and tab). `ThemeToggle` and `ThemeSwitch` go; a `useDarkMode` hook stays for the Appearance switch.
6. **Route.** `Route` gains `settings` (`/settings`). On a phone it shows the screen; at wider widths it shows the calendar, as the changes route does. Admin "My Account" on a phone navigates to it. Alternative: tab state only; rejected so a reload keeps the screen and the tab is a link like the others.
7. **Phone admin tab.** An admin's Settings tab is a button that opens the menu (it does not navigate), and is marked current while on `/settings`. A member's is a link to `/settings`.
8. **Admin page.** Its header holds the profile control too, but opens the Settings dialog directly (no menu, since the person is already on the admin page). The phone admin page has no tab bar and so no Settings entry; this is a gap against the issue, noted for follow-up.
9. **Mock tests.** Layout tests follow the existing pattern at 390, 768 and 1440 through the test viewport helper.

## Risks / Trade-offs

- [Twelve colours that all pass 4.5:1 against surface may look alike] -> adjust only failing values, note them beside the token.
- [Removing the header dark mode button leaves the phone admin page without any dark switch] -> the stored choice still applies; the gap is recorded.
- [Board marks the chosen bubble by a ring only] -> add `aria-pressed` and an accessible name; the ring is not the only cue for screen readers, and the cross is not the only cue for taken (disabled state and name).

## Deviations from the boards and the issue

- The board's Admin choice is a link; it is a button that navigates, as the rest of the app routes in script. The menu is a plain group named "Settings", as on the boards, not an ARIA menu.
- The board's `/settings` is screen state only; this build adds a `/settings` route so a reload keeps the screen. On tablet and desktop that route shows the calendar.
- Bad name from the server shows the fixed text "That name is not valid." (the server's own text is raw validation text).
- The admin page's header holds the profile control and opens the dialog directly. The phone admin page has no tab bar, so no Settings entry there (gap against the issue, recorded in the wiki).
- Light-theme values of red, indigo, brown and lime were nudged to keep the existing contrast tests passing (board values noted in tokens.css).
- The issue says the dark mode and Admin buttons leave the header; the admin page header also loses its dark mode toggle, so dark mode is reachable there through the profile dialog only.
- Taken-colour accessible names say "used by <name>", as the board does, though the bubbles show no names.
- Where the issue and boards differ: none found in layout; the boards add the large badge and "This device" caption inside Profile and a primary "Save name" on phone only, which are built as drawn.
