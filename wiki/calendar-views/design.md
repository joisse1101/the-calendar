# Calendar views design

## Current design

This section says how the views, the data path and the editing screens work and why. For what a visitor sees, see the [overview](overview.md).

### One events hook feeds every view

The hook in `web/src/hooks/useEvents.ts` takes the visible date range and returns the events, a status (loading, success or error), the error, whether this range or any range has been read, and two functions that read again. The page in `web/src/views/CalendarPage.tsx` calls it once and passes the list, filtered by [the chosen people](#filtering-by-people), to Month, Week or Day, which only group and draw it. One fetch per view was passed over because it would repeat the loading and error handling, and an edit would not show in the other views without extra code.

The hook keeps a map from date range to events for as long as the page is mounted, which includes a visit to the phone's Changes tab. A range read before is returned at once and read again each time it is chosen, so it is out of date only until that read answers. A range never read returns no events, already in the first render with the new dates, because the view stays on screen and would otherwise draw the previous range's events. A week or day is not served out of a month already read. The map has no size limit, because a visit reads few ranges, and a data-fetching library was passed over because this needs a few lines and has one caller.

There are two ways to read again. `reload` keeps the map and serves every Retry button and the return of the network. `invalidate` empties the map and then reloads, and the app calls it after a save, a delete, and a write that found the event changed or gone. For an edit the form stays open with the typed text while the views are read again. A delete that found the event changed calls it once Reload is pressed. So every view shows the new state. The whole map is emptied because an edit can move an event between ranges. Emptying on `reload` was passed over because an offline Retry would throw away the only data left. The events on screen stay during the read, because the hook's state holds them too. A read that started before `invalidate` is dropped even if it answers before React has cleaned up its effect, so it cannot put the old events back in the map.

### The API client and its errors

The functions listEvents, createEvent, updateEvent and deleteEvent in `web/src/api/client.ts` call the global fetch, check the response and throw an ApiError from `web/src/api/errors.ts`. The error carries the status, so components never read a raw response. A network failure becomes an ApiError with its own status value, so it falls into the generic branch. The client reads event types and schemas from the shared package (imported as @calendar/shared), so field names are defined once and the response is validated at the boundary. The client also reports an answer that refuses the device, so the page can ask for its state again, see the [device access design](../device-access/design.md#when-it-asks).

### Grouping by day

`web/src/lib/groupByDay.ts` groups events by the local date of their start, and the three views all call it. A single function means a day boundary bug has one place to live, and local dates keep an event near midnight on the day the visitor expects. The tests cover events near midnight.

### Who an event is for

`web/src/lib/eventPeople.ts` turns a list of name ids into the colour class, the marks, the words and the full names, and counts how many dots fit a phone day. It is pure, so every rule is tested without a page, and the chip, the day view and the phone grid cannot disagree. The colour follows a name's place among all names in id order, disabled ones included, which is also how a badge gets its colour. The marks are told apart against every name, disabled ones included, so disabling a name does not change another person's mark.

`web/src/views/EventButton.tsx` is the one place that knows which form of chip each view uses, and it gives the button its accessible name. It takes a `place` (month, week, day or list) instead of separate switches for time and stacking, so a view cannot pick a mix the design does not have.

The session is read once, so an event can name someone added since. `web/src/hooks/useUnknownNames.ts` asks for the session again once for each such id, over all the events the page has read. Asking once stops a loop when the answer still lacks the id.

### Choosing people

`web/src/components/PeoplePicker.tsx` is one controlled component that takes the chosen name ids and reports the next list, so the form and the filter share it. The rules for a press, including "all or none means Everyone", are pure functions in `web/src/lib/eventPeople.ts`. The text of a pressed toggle is bold, and each toggle keeps a hidden bold copy of its text so that pressing it moves nothing.

The form keeps the ids the person chose and works out on each render what it shows and sends: those ids without the disabled names the event did not already have. Pruning in the error handler was passed over because the new session answers only after the handler has run. A save refused with a message that starts with `people:` asks for the session again and tells the person to check who the event is for.

The last editor comes into the form as a property, from the same change-log lookup as the Day view, so the form reads the log for it no second time.

### Filtering by people

The filter lives in the calendar page, which works out the shown events once and passes them to the views and to the selected day's line, so counts, empty messages and phone dots cannot disagree. The check for unknown ids and the last editor lookup still use every event read. Filtering happens in the browser, because a range is small and already held, so changing the filter reads nothing.

`web/src/hooks/usePeopleFilter.ts` keeps the choice in `localStorage` as a list of ids. On every render it drops ids that are unknown or disabled and turns an empty or complete list into Everyone, so a session that is read again takes effect at once. A storage that throws, or a record that cannot be read, is ignored, as for the theme. Without a session there are no names, so the page shows no filter.

`web/src/views/PeopleFilterButton.tsx` draws the phone's button and the sheet it opens. The button takes the rest of its row and cuts a long list of names short, so changing the choice moves nothing.

### Grid for the month, lists for week and day

Month is an ARIA grid (rows, gridcells and arrow-key movement) because it is a two-dimensional table of days. Only one cell is in the tab order at a time (roving tabindex), so Tab leaves the grid in one step and arrows move inside it. Arrow keys, Home, End and Enter are handled only when the cell itself has focus, so events inside a cell keep their own keys. Week uses one list per day and Day uses one list, because a list gives a screen reader the item count with no extra work. The Day view shows a text for an empty day, and the Week view shows one text for an empty week, instead of a blank space.

### Status handling

Until the first successful read the page shows a status line in place of the view. After that the view stays, and a range with nothing to show is drawn as unread, with no count and no empty message. When the server answers with an error the page shows an alert with a Retry button, and a later failed read keeps the events already shown.

While a range with nothing to show loads after the first success, the page lays a bar over the top edge of the calendar area. The bar is out of the page flow, so nothing moves, and it holds visually hidden text in a `status` role. A CSS animation delay, the `--loading-delay` token, keeps it invisible for about 300 ms, so a fast answer on a home network does not become a new flicker. It is hidden with opacity, because `visibility` would hide the text from a screen reader too. A background read of a remembered range shows no indicator. A status line in the flow was passed over because it pushes the view down, and a header label because the phone header can wrap.

The form and the delete dialog map 409 to a stale message, 429 to a try-again message and anything else to a "Couldn't save" or "Couldn't delete" message, and they stay open on any failure. After a 409 the form reads the change log once to name who changed the event.

The form asks only for a date and a time, so `web/src/editing/validateForm.ts` derives the end: one hour for a new event, the old length for an edit, and whole days for an all-day event. An end field was passed over because the design canvas has none. Keeping the input after a failure means a rate limit costs nothing but a second press.

### Offline state

A read that gets no answer, of the events or of the change log, means the server cannot be reached. The page then passes `offline` to the header component, which shows "Refresh failed" and the banner from `web/src/components/OfflineBanner.tsx`. The browser's offline event adds to this, because a read is the only proof the server is there. When the events are read again after a failure, the page asks the app to read the change log too, so one Retry brings both back.

Writes are never disabled. The browser can be wrong about the connection, and a write that fails keeps the form or dialog open, so disabling the buttons would only hide an action that might work.

### The version travels with the event

The form and the delete dialog send the version of the event they were opened with, unchanged. A 409 means someone saved first. The form then shows StaleMessage and, when the server sent its copy, a "Reload their version" button that swaps the form to that copy and its new version. The message sits in its own component, `web/src/editing/StaleMessage.tsx`, so the later edit-clash change can replace it without touching the form.

### Editor name from the device

The server takes the editor name from the registered device, so the client sends none. The event form and the delete dialog only show it, read with `useSession` from `web/src/session/SessionContext.ts`. See the [change log design](../change-log/design.md).

### Tests use an in-memory mock server

`web/src/api/mockServer.ts` offers createMockServer, a fake of the API that stores events, devices and names, checks versions, refuses what the server refuses and answers through the fetch layer. A test can act as another device (fetchAs). Tests of parts that need a registered device wrap them in the TestSession helper from `web/src/test/session.tsx` instead of asking for a session. It can be told to fail (failNext), answer 429 (rateLimitNext) or stall (stallNext). Mocking fetch per test was passed over because it hides the version rule, which is the main thing to check.

## Checked and unchecked

Checked against the code and tests in `web/src/`. Assumed: the fake and the real server agree on the version rule, because the fake follows the same shared types and no test runs both. Unchecked: the screens in a real browser against the real server. Unchecked: the loading bar, its delay and its announcement in a real browser and screen reader, and whether month rows grow when events arrive.
