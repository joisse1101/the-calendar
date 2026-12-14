# Tasks

## 1. Events hook

- [x] 1.1 In `web/src/hooks/useEvents.ts`, replace the one remembered read with a map from range to events, and return for a changed range that range's cached events (with `hasLoaded` true) or one constant empty array, already in the first render. Verify with tests in `useEvents.test.tsx`: a return to a read range gives its events while the fetch is stalled and then the new answer; a change to an unread range gives no events in every render; a failed background read with status 500 keeps the cached events and reports the error.
- [x] 1.2 Add `invalidate`, which empties the map and reloads, and `hasEverLoaded`, set by the first successful read and never cleared. Verify with tests in `useEvents.test.tsx`: after `invalidate` the shown events stay during the refetch and another range read earlier comes back empty; `reload` leaves the other ranges cached; `hasEverLoaded` stays true on a move to an unread range.

## 2. Calendar page

- [x] 2.1 In `web/src/views/CalendarPage.tsx`, draw the views when `hasEverLoaded` or offline, and keep the "Loading events…" line only for the time before the first successful load. Verify with tests in `CalendarPage.test.tsx`: with a stalled next range the grid of the new month is shown with no events and no count, and the week view does not say "Nothing planned this week."; a 500 on an unread range shows the alert and no events of the previous range; after moving to another month, exactly one day is in the tab order.
- [x] 2.2 Add the indicator for later loads: a bar over the top edge of the calendar area in `CalendarPage.css`, out of the page flow, with visually hidden text in a `status` role and a CSS delay of about 300 ms before the bar shows, using design tokens only. Verify with a test that the status is present during a stalled later load and gone after it, and that `style-check.test.ts` passes.
- [x] 2.3 Add `invalidate` to `CalendarPageHandle` and call it from `web/src/editing/CalendarApp.tsx` after a save, a delete and a write that found the event changed or gone, keeping `reload` for the change list's Retry. Verify with a test in `CalendarApp.test.tsx`: read two months, save in one, move to the other with the fetch stalled, and no remembered events show.
- [x] 2.4 Docs task: `wiki/calendar-views/overview.md` modified (what is on screen while events load and on a return to a period) and `wiki/calendar-views/design.md` modified (the Status handling and events hook sections of `## Current design`: the cache, `reload` against `invalidate`, the indicator). Verify: `python scripts/check_docs.py`.

## 3. Final checks

- [x] 3.1 Run `npm run build` and `npm test` from the repo root and verify both exit with code 0.
- [x] 3.2 Run `npm run dev` with mock events in a scratch database under `.scratch/`, and at desktop and phone widths move by previous, next, Today and view switches. Verify that the view never disappears after the first load, a month seen before shows its events at once, the indicator moves nothing, and note whether month rows change height when events arrive.
