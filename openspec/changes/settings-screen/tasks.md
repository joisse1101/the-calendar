# Tasks

## 1. Data layer

- [x] 1.1 Add `updateOwnProfile` to `web/src/api/client.ts` (typed `{ name?, colour? }`, returns the registered state; a 409 `colour_taken` keeps `takenColours` on the error) and extend `web/src/api/mockServer.ts` with `PATCH /api/me` (rename case-insensitive uniqueness, taken colours, 400 on bad input, colours on session names and admin overview). Verify with new cases in `web/src/api/mockServer.test.ts` and a client test, run via `npm test -- web/src/api`.
- [x] 1.2 Add `update(state)` to `Session` and `SessionProvider` so a registered answer replaces the session. Verify in `web/src/session/SessionProvider.test.tsx` that names and colour change after `update`.

## 2. Colour

- [x] 2.1 Add the twelve `--person-<id>` tokens and `--person-none` in light and dark to `web/src/styles/tokens.css`, remove `--editor-N`, and update `tokens.test.ts` and `contrast.test.ts` to loop over them. Verify with `npm test -- web/src/styles` passing.
- [x] 2.2 Replace `colourSlot` with the stored colour in `lib/people.ts`, `lib/eventPeople.ts`, `components/EditorBadge`, `PeopleMarks`, `PeoplePicker`, `EventChip`, `views/phoneColours.ts`, `PhoneBand`, `PhoneCalendar` and their CSS. Verify with updated tests in `lib/people.test.ts`, `lib/eventPeople.test.ts`, `EventChip.test.tsx`, `PeoplePicker.test.tsx` (stored colour used, null colour neutral, unlisted name neutral).

## 3. Settings components

- [x] 3.1 Build `ColourPicker`, `NameForm` and `SettingsPanel` per the boards (copy, sections, accessible names, crossed-out taken colours, error and saved notes, `colour_taken` redraw) with their CSS. Verify with component tests for every scenario of the `settings-screen` requirements "Settings sections", "Saving a name" and "Choosing a colour", using the mock server.
- [x] 3.2 Build the `useDarkMode` Appearance switch ("Dark mode") and remove `ThemeToggle` and `ThemeSwitch`. Verify with a test that the switch toggles the theme and the choice persists.

## 4. Entry points

- [x] 4.1 Add the `settings` route to `routing/useRoute.ts`, the Settings tab in `TabBar` (link for a member, menu button for an admin) and `SettingsScreen` shown in place of the calendar on `/settings` on a phone, with the "Admin" label next to an admin's name. Verify with tests of the "Phone entry" scenarios at 390 px, including reload on the route and the admin menu choices.
- [x] 4.2 Replace `DeviceAccount` with `ProfileControl` and `AccountMenu`, open `SettingsDialog` (heading, three sections, Done, Escape, focus return), remove the header dark mode toggle, Admin button and phone strip from `PageShell`, `CalendarApp` and `AdminPage`. Verify with tests of "Tablet and desktop entry" and "Entry points leave the header" at 768 and 1440 px, and the updated `PageShell`, `CalendarApp` and `AdminPage` tests.

## 5. Docs and checks

- [x] 5.1 Write `wiki/settings/overview.md` and `wiki/settings/design.md`, update the touched wiki pages, `wiki/Home.md`, `wiki/_Sidebar.md` and the `CLAUDE.md` routing row. Verify with `python scripts/check_docs.py` exiting 0.
- [x] 5.2 Run `npm run build` and `npm test` from the repo root. Verify both exit 0.
- [x] 5.3 Run the app on a database under `.scratch/` and compare the screens with the boards at 390 x 844, 768 and 1440 px. Verify by screenshots, with deviations recorded in design.md.
