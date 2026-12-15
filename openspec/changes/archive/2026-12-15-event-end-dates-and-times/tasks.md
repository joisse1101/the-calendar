# Tasks

`npm run build` type-checks the web test files too, so each group updates every test and fixture its change breaks (`web/src/views/fixtures.ts` and so on) and ends with a green build.

## 1. Optional end and time zone in the data and the API

- [x] 1.1 In `shared/src/index.ts` make `end` nullable on the event and required-but-nullable on both write bodies, add `timeZone` (nullable on the event, required and validated on writes) and the end rule of design.md "Wire form and validation". Verify with tests in `shared/src/index.test.ts`, including a day that differs between the zone and UTC and a bare offset.
- [x] 1.2 Server: a new schema step (edit no earlier one) rebuilding `events` as in design.md "Stored form", `events.ts` reading and writing `end` and `time_zone` and using the range rule with `COALESCE`, and `scripts/smoke_pi.sh` sending `end` and `timeZone`. Verify with tests in `db.test.ts` (a database at the previous schema version upgrades with every event, person row, change-log row, name and device kept, one-hour timed ends removed, other ends kept, a deleted id not reused, also when every event was deleted, and a foreign key violation stopping the step with its table and rowid), `events.test.ts` and `app.test.ts`.
- [x] 1.3 Web plumbing so the build passes, with no visible new control: `mockServer.ts` (same range rule and fields), `validateForm.ts` sending `end` and `timeZone` as design.md "Time zone sent by the page" and "All-day ends" say (a new timed event now has no end; an edit keeps its stored end length, and an original without an end keeps none), `groupByDay.ts` accepting a null end, and fixtures. Verify with the web tests and `npm run build`.
- [x] 1.4 Docs task: `wiki/calendar-server/overview.md` modified, `wiki/calendar-server/reference.md` modified (fields, errors, the table), `wiki/calendar-server/design.md` modified, `wiki/deployment/overview.md` modified (the update removes one-hour ends and going back needs a restore) `wiki/deployment/design.md` modified and `wiki/deployment/fixing-a-stopped-upgrade.md` modified (the new step can stop on a broken reference). Verify: `python scripts/check_docs.py`.

## 2. Multi-day events and end times in the views

- [x] 2.1 Make `groupByDay` return items with `day` and `days` in the order of design.md "Days, order and lanes", add the lane module in `web/src/lib/`, and the time text of "Words and chips". Verify with unit tests: all-day spans, timed events on the start day only, ordering, lane reuse, gaps, an all-day end at local midnight, a run across a week boundary and a month boundary, and each time text.
- [x] 2.2 Month, week, day view and phone list: chips and accessible names as design.md "Words and chips", bars with lanes and gaps as the design files draw them, "+N more" counting events only. In the day view keep "Last changed by" on the row at 768 px (a departure: `Tablet.dc.html` wraps it). Verify with the view tests, `tabletLayout.test.tsx` and `visibility.test.tsx`.
- [x] 2.3 Phone grid bands as design.md "Phone grid", with band tint and initial colours added to `contrast.test.ts`. Verify with tests in `phoneLayout.test.tsx` (band spans, two lanes, third event as a dot, day names).
- [x] 2.4 Docs task: `wiki/calendar-views/overview.md` modified, `wiki/calendar-views/design.md` modified, `wiki/ui-design/overview.md` modified, `wiki/ui-design/design.md` modified, `wiki/responsive-layout/overview.md` modified and `wiki/responsive-layout/design.md` modified. Verify: `python scripts/check_docs.py`.

## 3. End date and end time in the form

- [x] 3.1 `EventForm.tsx` and `validateForm.ts`: the fields, messages, Clear buttons and earlier text of design.md "Form", replacing the kept-length rule of task 1.3. Verify with tests in `validateForm.test.ts`, `EventForm.test.tsx`, `sheets.test.tsx`, `CalendarApp.test.tsx` and `touch-targets.test.ts`: every scenario of the event-editing delta.
- [x] 3.2 Docs task: `wiki/calendar-views/overview.md` modified, `wiki/calendar-views/design.md` modified and `wiki/ui-design/overview.md` modified (the form). Verify: `python scripts/check_docs.py`.

## 4. Final checks

- [x] 4.1 Run `npm run build`, `npm test` and `python scripts/check_docs.py` from the repo root and verify each exits with code 0.
