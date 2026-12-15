# Tasks

`npm run build` type-checks the web test files too, so each group updates every test and fixture its change breaks and ends with a green build.

## 1. Repeat dates and scoped writes in shared

- [x] 1.1 Add `shared/src/repeat.ts`, exported from `@calendar/shared`: the rule schema and normaliser (design.md "Rule and stored form"), local date and zone helpers, date generation and `occurrencesInRange` (design.md "Dates" and "Range"). Verify with tests in `shared/src/repeat.test.ts`: every scenario of the event-repeats requirements "Repeat rules", "Dates that do not exist" and "Wall-clock time across daylight saving", in explicit zones including one in the southern hemisphere, a daily series started years before the range, and 29 February every 100 years.
- [x] 1.2 Add `planUpdate` and `planDelete` (design.md "Scoped writes") beside it. Verify with tests in `shared/src/seriesWrites.test.ts` for each bullet of that section and each scenario of "Changing part of a series" and "Deleting part of a series".

## 2. Repeats in the data and the API

- [ ] 2.1 `shared/src/index.ts`: `repeat` required on write bodies, optional `scope` and `occurrenceDate` on update and delete, the four new answer fields, `scope` and `occurrenceDate` on change-log entries, and the rule-gives-a-date check. Verify with tests in `shared/src/index.test.ts`.
- [ ] 2.2 Server: one new schema step (edit no earlier one), `events.ts`, `app.ts` (range limit, `occurrenceDate` on GET by id, the check order of design.md "Wire form"), and `scripts/smoke_pi.sh` sending `repeat`. Verify with tests in `db.test.ts` (a database at the previous version keeps every row, `updated_by` comes from the newest log row), `events.test.ts` and `app.test.ts`: every scenario of the event-api and event-storage deltas and "One version for a series".
- [ ] 2.3 Web plumbing so the build passes, with no new visible control: `api/client.ts` (scoped delete, occurrence read), `api/mockServer.ts` using the shared functions (same checks, fields and log), form and delete code sending `repeat`, and `scope` and `occurrenceDate` for a repeating event (scope `one`), and test fixtures. Verify with the web tests and `npm run build`.
- [ ] 2.4 Docs task: `wiki/calendar-server/overview.md` modified, `wiki/calendar-server/reference.md` modified (fields, scope, errors, tables), `wiki/calendar-server/design.md` modified and `wiki/deployment/overview.md` modified (going back needs a restore). Verify: `python scripts/check_docs.py`.

## 3. Repeats in the views and the change list

- [ ] 3.1 Key items by `id@occurrenceDate` in grouping, lanes, lists and focus; add the repeat mark, "repeats" in accessible names and `describeRepeat` under day view rows, as `app/calendar.js` and `app/app.css` draw them. Verify with unit and view tests: two occurrences of one series in a week, a repeating multi-day event, and the calendar-views delta.
- [ ] 3.2 Name the last editor from `updatedBy` and the session names, remove `useLastEditors`, and word scoped entries in `ChangeList`. Verify with the view, `RecentChanges` and `CalendarApp` tests: the recent-changes delta and "Who changed it".
- [ ] 3.3 Docs task: `wiki/calendar-views/overview.md` modified, `wiki/calendar-views/design.md` modified, `wiki/change-log/overview.md` modified, `wiki/change-log/design.md` modified, `wiki/ui-design/overview.md` modified and `wiki/ui-design/design.md` modified. Verify: `python scripts/check_docs.py`.

## 4. Repeats in the form and delete dialog

- [ ] 4.1 `EventForm.tsx` and `validateForm.ts`: "Repeats", the custom fields, summary, messages and scope selector of design.md "Form", with the markup and styles of `app/calendar.js` and `app/app.css`, keeping tap targets and no movement of other controls on typing; the earlier text and reload read the occurrence. Verify with `validateForm.test.ts`, `EventForm.test.tsx`, `sheets.test.tsx`, `CalendarApp.test.tsx` and `touch-targets.test.ts`: every scenario of the event-editing delta, and design.md "Another time zone": an unchanged save, a rule change and a time change from a zone on the other side of midnight, for a timed and an all-day series.
- [ ] 4.2 `DeleteDialog.tsx`: the chosen scope and its sentence. Verify with `CalendarApp.test.tsx`: the event-deletion delta.
- [ ] 4.3 Docs task: `wiki/calendar-views/overview.md` modified, `wiki/calendar-views/design.md` modified, `wiki/responsive-layout/overview.md` modified and `wiki/responsive-layout/design.md` modified (the form at each width); update `CLAUDE.md` "Current state" and "Open design points" for repeats. Verify: `python scripts/check_docs.py`.

## 5. Final checks

- [ ] 5.1 Run `npm run build`, `npm test` and `python scripts/check_docs.py` from the repo root and verify each exits with code 0.
