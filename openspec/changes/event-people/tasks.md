# Tasks

`npm run build` type-checks the web test files too, so each group updates every test and fixture its change breaks (`web/src/views/fixtures.ts`, `web/src/test/session.tsx` and so on) and ends with a green build.

## 1. Remove categories

- [x] 1.1 Remove `category` from the event schemas in `shared/src/index.ts`, add a new schema step in `server/src/db.ts` that runs `ALTER TABLE events DROP COLUMN category` (edit no earlier step), and remove it from `server/src/events.ts`. Send no category from `scripts/smoke_pi.sh`. Verify with tests in `shared/src/index.test.ts`, `server/src/events.test.ts`, `app.test.ts` and `db.test.ts`, including that a database at the previous schema version with events and change-log rows upgrades and keeps them.
- [x] 1.2 Remove categories from the web page: delete `web/src/components/categories.ts`, the Category choice and earlier-text line in `EventForm.tsx` and `validateForm.ts`, the category column of the day view, and the `Legend` in `PageShell.tsx` and `PhoneCalendar.tsx` with its styles. Chips and phone dots take one neutral style for now, using the Everyone colour (`--brand-accent`). Remove the `--event-*` tokens and their tests, keep one contrast pair for the interim chip tint, and delete the `legend` row of `web/src/styles/visibility.ts` with its check. Update `web/src/api/mockServer.ts` and the client tests. Verify with the web tests and `npm run build`.
- [x] 1.3 Docs task: `wiki/calendar-server/reference.md` modified, `wiki/calendar-server/design.md` modified, `wiki/calendar-views/overview.md` modified, `wiki/calendar-views/design.md` modified, `wiki/ui-design/overview.md` modified, `wiki/ui-design/design.md` modified, `wiki/responsive-layout/overview.md` modified, `wiki/responsive-layout/design.md` modified, `wiki/deployment/overview.md` modified (the update drops categories, and going back needs a restore) and `wiki/deployment/design.md` modified. Remove categories and the legend, and rewrite the category paragraph under "Open design points" in `CLAUDE.md`. Verify: `python scripts/check_docs.py`.

## 2. People in the data and the API

- [x] 2.1 In `shared/src/index.ts` add `people` to the event and write schemas (required, positive integers, at most 100), change the registered session to `nameId` and `names: {id, name, isDisabled}[]`, and add the pure function of design.md "Normalising a list of people". Verify with tests in `shared/src/index.test.ts` for each of its five rules.
- [x] 2.2 Server: a new schema step creating `event_people` as in design.md, `events.ts` reading and writing people in the same transaction as the event (delete included, version check before the people check), `app.ts` answering a refusal with 400 `people: ...`, and `devices.ts` answering the new session shape, and `scripts/smoke_pi.sh` sending `"people":[]`. Verify with tests in `events.test.ts`, `app.test.ts`, `devices.test.ts` and `db.test.ts`: existing events read as Everyone, stale edit with bad people is 409, a failed write stores no people.
- [x] 2.3 Web plumbing: `mockServer.ts` applies the same function and session shape (seed events take optional `people`), `SessionContext` offers `nameId` and the names with their disabled flag while badge colours stay as today, and the event form sends the event's `people` unchanged (empty for a new one). Verify with tests in `mockServer.test.ts`, `SessionProvider.test.tsx` and `EventForm.test.tsx`, and `npm run build`.
- [x] 2.4 Docs task: `wiki/calendar-server/overview.md` modified, `wiki/calendar-server/reference.md` modified (fields, errors, device state, the `event_people` table), `wiki/calendar-server/design.md` modified and `wiki/device-access/design.md` modified (session answer, colours by name id). Verify: `python scripts/check_docs.py`.

## 3. Who an event is for, in the views

- [x] 3.1 Add the pure module of design.md "Marks, colours and words" in `web/src/lib/`, with tests for colour class, three marks and "+N", matching first letters, a name that starts another ("Jane" and "Jane Doe"), disabled names still counted, shared first names and an unknown id.
- [x] 3.2 Make `EventChip` and `EventButton` show people as in design.md "The chip" and the design files (stacked and one-line forms, the month, week, day and phone list variants, accessible name), name the people in the day view row, and remove the editor badges from the month, week and phone list, with the `MonthView.css` rule that hid them and the `editor badge in month cell` row of `visibility.ts`. In `CalendarPage`, over all events read, ask the session again once for each unknown id. Verify with tests in `EventChip.test.tsx`, the view tests, `tabletLayout.test.tsx`, `visibility.test.tsx` and contrast checks in `contrast.test.ts` as in design.md "The chip".
- [x] 3.3 Phone grid dots as in design.md "Phone": person colours, split, long for Everyone, "+N" when full, and the day label naming who. Verify with tests in `phoneLayout.test.tsx`.
- [x] 3.4 Docs task: `wiki/calendar-views/overview.md` modified, `wiki/calendar-views/design.md` modified, `wiki/ui-design/overview.md` modified, `wiki/ui-design/design.md` modified, `wiki/responsive-layout/overview.md` modified, `wiki/responsive-layout/design.md` modified, `wiki/change-log/overview.md` modified and `wiki/change-log/design.md` modified (where the last editor shows). Verify: `python scripts/check_docs.py`.

## 4. Choosing people in the form

- [x] 4.1 Add `PeoplePicker` in `web/src/components/` as in design.md "Picker and filter", with tests for every scenario of the spec requirement "Choosing people".
- [x] 4.2 Use it in `EventForm.tsx` as "Who is it for", order the fields Title, All day, Date, Time, people as the design does, add "For:" to the earlier text and "Last changed by <first name>" to the edit form, and handle a 400 `people:` answer as in design.md "Session and names in the web page". Verify with tests in `EventForm.test.tsx`, `sheets.test.tsx` and `CalendarApp.test.tsx`.
- [x] 4.3 Docs task: `wiki/calendar-views/overview.md` modified, `wiki/calendar-views/design.md` modified and `wiki/ui-design/overview.md` modified (the picker), and `wiki/change-log/overview.md` modified (the form names the last editor). Verify: `python scripts/check_docs.py`.

## 5. Filtering by people

- [ ] 5.1 Keep the filter in `CalendarPage` with its `localStorage` record as in design.md "Picker and filter", pass the matching events as design.md says, add rows for the filter bar, button and sheet to `visibility.ts`, and draw the "Showing" bar above the selected day on tablet and desktop. Verify with tests in `CalendarPage.test.tsx`: what shows, counts and empty messages, no extra request, remembered after a remount, pruned disabled ids, throwing storage.
- [ ] 5.2 Phone: the "Showing: <names>" button beside the view choice, the "Whose calendar" sheet, and the "Dark" switch moved into the name strip on both tabs. Remove `ThemeSwitch` from the tools row, show that row on the Calendar tab only, and pass the switch to `DeviceAccount` from `CalendarApp` only, so the admin page stays without one. Verify with tests in `phoneLayout.test.tsx`, `DeviceAccount.test.tsx` and `routes.test.tsx`.
- [ ] 5.3 Docs task: `wiki/calendar-views/overview.md` modified, `wiki/calendar-views/design.md` modified, `wiki/responsive-layout/overview.md` modified, `wiki/responsive-layout/design.md` modified, `wiki/change-log/overview.md` modified and `wiki/change-log/design.md` modified (the name strip). Verify: `python scripts/check_docs.py`.

## 6. Final checks

- [ ] 6.1 Run `npm run build` and `npm test` from the repo root and verify both exit with code 0.
