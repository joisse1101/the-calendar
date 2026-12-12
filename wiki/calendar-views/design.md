# Calendar views design

## Current design

This section says how the views, the data path and the editing screens work and why. For what a visitor sees, see the [overview](overview.md).

### One events hook feeds every view

The hook in `web/src/hooks/useEvents.ts` takes the visible date range and returns the events, a status (loading, success or error), the error and a reload function. The page in `web/src/views/CalendarPage.tsx` calls it once and passes the list to Month, Week or Day, which only group and draw it. One fetch per view was passed over because it would repeat the loading and error handling, and an edit would not show in the other views without extra code. After a save or delete the app calls reload, so every view shows the new state.

### The API client and its errors

The functions listEvents, createEvent, updateEvent and deleteEvent in `web/src/api/client.ts` call the global fetch, check the response and throw an ApiError from `web/src/api/errors.ts`. The error carries the status, so components never read a raw response. A network failure becomes an ApiError with its own status value, so it falls into the generic branch. The client reads event types and schemas from the shared package (imported as @calendar/shared), so field names are defined once and the response is validated at the boundary.

### Grouping by day

`web/src/lib/groupByDay.ts` groups events by the local date of their start, and the three views all call it. A single function means a day boundary bug has one place to live, and local dates keep an event near midnight on the day the visitor expects. The tests cover events near midnight.

### Grid for the month, lists for week and day

Month is an ARIA grid (rows, gridcells and arrow-key movement) because it is a two-dimensional table of days. Only one cell is in the tab order at a time (roving tabindex), so Tab leaves the grid in one step and arrows move inside it. Arrow keys, Home, End and Enter are handled only when the cell itself has focus, so events inside a cell keep their own keys. Week uses one list per day and Day uses one list, because a list gives a screen reader the item count with no extra work. Both show a text for an empty day instead of a blank space.

### Status handling

The page shows a status line while loading and an alert with a Retry button on failure, and draws a view only after success. The form and the delete dialog map 409 to a stale message, 429 to a try-again message and anything else to a generic failure, and they stay open on any failure. Keeping the input after a failure means a rate limit costs nothing but a second press.

### The version travels with the event

The form and the delete dialog send the version of the event they were opened with, unchanged. A 409 means someone saved first. The form then shows StaleMessage and, when the server sent its copy, a Reload event button that swaps the form to that copy and its new version. The message sits in its own component, `web/src/editing/StaleMessage.tsx`, so the later edit-clash change can replace it without touching the form.

### Editor name from the picker

`web/src/lib/editor.ts` exports getEditorName and setEditorName. The name is stored in localStorage under the key calendar-editor-name, set by the "Editing as" picker. The client calls getEditorName on every write, so no other file needed to change when the picker replaced the earlier placeholder. See the [change log design](../change-log/design.md).

### Tests use an in-memory mock server

`web/src/api/mockServer.ts` offers createMockServer, a fake of the API that stores events, checks versions and answers through the fetch layer. It can be told to fail (failNext), answer 429 (rateLimitNext) or stall (stallNext). Mocking fetch per test was passed over because it hides the version rule, which is the main thing to check.

## Checked and unchecked

Checked against the code and tests in `web/src/`. Assumed: the fake and the real server agree on the version rule, because the fake follows the same shared types and no test runs both. Unchecked: the screens in a real browser against the real server.
