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

`web/src/lib/groupByDay.ts` groups events by local date, and every view calls it. It returns for each day the items `{ event, day, days }`, ordered multi-day first, then all-day, then timed, each kind by start, then id, then occurrence date. An all-day event covers its start day to its end day, and an end at local midnight belongs to the day before. A timed event covers its start day only, because its end is on the same day in the zone it was written in, and an older one that runs over days is not drawn across them. `eventKey` in the same file names an item: `id@occurrenceDate` for an occurrence of a series, else the id. The server answers each occurrence as an event with the series id and version, so the id alone no longer tells two dates of one series apart. Lanes, the lists' React keys and the phone's band and dot checks all use the key, so two occurrences of one series in a week never collide. A single function means a day boundary bug has one place to live, and local dates keep an event near midnight on the day the visitor expects.

The time written for an item comes from `web/src/lib/calendarDates.ts`. An end is written only when it is later than the start on the same local day, so a viewer in another zone never reads an end that belongs to the next day.

### Rows for events over several days

`web/src/lib/lanes.ts` is a pure module that gives each multi-day event one row, called a lane, for each Monday to Sunday week: the first lane free on the day it starts in that week. A day's list is returned in lane order, with a gap where another day of the week uses a lane, so an event stays on one line from day to day. A gap counts as one of a month cell's three rows but not as a hidden event. A lane per week, not per month, was chosen because each week is its own row of the grid.

In the month the first chip of a run in each week is sized to the days it covers and lies over their chips, so the title has the whole run. The covered chips have no text and are not tab stops, but keep their name and open the same event. One element spanning grid columns was passed over because each day is a gridcell that holds its own list. The week repeats the title on each day, and because a title wraps there, a gap is an unseen copy of the chip in that lane, so the rows line up. A lane used twice in one week by events with titles of different heights can still be a line out.

### Who an event is for

`web/src/lib/eventPeople.ts` turns a list of name ids into the colour class, the marks, the words and the full names, and counts how many dots fit a phone day. It is pure, so every rule is tested without a page, and the chip, the day view and the phone grid cannot disagree. The colour is the name's stored colour, looked up among all names, disabled ones included, which is also how a badge gets its colour. The marks are told apart against every name, disabled ones included, so disabling a name does not change another person's mark.

`web/src/views/EventButton.tsx` is the one place that knows which form of chip each view uses, and it gives the button its accessible name. It takes a day's item and a `place` (month, week, day or list) instead of separate switches for time and stacking, so a view cannot pick a mix the design does not have.

The session is read once, so an event can name someone added since, as one of its people or as its last editor (`updatedBy`). `web/src/hooks/useUnknownNames.ts` asks for the session again once for each such id, over all the events the page has read. Asking once stops a loop when the answer still lacks the id.

### Repeating events in the views

`web/src/components/EventChip.tsx` draws the repeat mark when its `repeats` prop is set, and `EventButton` sets it, and adds "repeats" to the accessible name, for any event whose `repeat` is not null. The chip is the same in every view, so the mark cannot be missing from one. The Day view's rule line comes from `describeRepeat` in `web/src/lib/describeRepeat.ts`, a pure function of the rule and the occurrence's date. It follows `calendar.js` of the design, except that a monthly weekday rule uses the rule's stored `nth` (5 is the last), so a series split on a date that is also its fourth Tuesday still says "last". A phone has no rule line, because its day list is one line per event.

### Repeat fields in the form

The model of the repeat fields is in `web/src/editing/repeatValues.ts` and follows `customFrom`, `repeatOf` and `ruleFrom` of the design's `calendar.js`: the form holds the choice (`none`, a preset or `custom`), the custom box's values as text, and the scope. `web/src/editing/RepeatFields.tsx` draws them. `validateForm` runs the custom checks first, then builds the rule, and the shared schema's check that the rule gives a date shows as the repeat end message, so the form and the server cannot disagree about it. A server refusal that names `repeat` shows the same message.

The form shows the browser's dates and the rule's `days` and `until` are in the zone that is sent, so the form moves them by the shift, which is the browser's date of an instant minus its date in that zone. On opening they move by the shift of the occurrence, and on saving by minus the shift of the sent start, so a rule the person did not touch goes back as stored. Fields that still say what they said on opening send the stored rule as it is, `nth` included. Otherwise the rule is built from the fields and `nth` goes back only while the date is the one the form opened on, because the server fills it from the new date. An edit of a series always sends the stored zone, never the browser's. A typed time is still the browser's instant, and a typed all-day date is sent as 00:00 of that date minus the shift, and its end date as 23:59, in the series' zone through the shared `toInstant`. The shared end rule of the same day in the series' zone can refuse a timed series that crosses midnight there, and the form then shows the end time message.

With "This event" chosen the form sends `repeat: null`, the scope `one` and the occurrence date, and hides the custom checks, so a stale value in a hidden field cannot block a save. The scope and the occurrence date come from `seriesTargetOf`, which the delete dialog uses too, so a save and a delete name the same date. `DeleteDialog` takes the scope the form had when Delete was pressed and writes the sentence for it, so the dialog asks nothing a second time. The reload after a clash fetches the occurrence with `getEvent(id, occurrenceDate)` and starts again on "This event", because the saved copy has no unsaved choice to keep.

The summary line is always drawn and has a one-line `min-height`, so choosing "Does not repeat" or typing a number moves nothing below it. Showing it only when it has text was passed over because the people toggles would then jump. The weekday toggles do not change weight when pressed, for the same reason.

### Choosing people

`web/src/components/PeoplePicker.tsx` is one controlled component that takes the chosen name ids and reports the next list, so the form and the filter share it. The rules for a press, including "all or none means Everyone", are pure functions in `web/src/lib/eventPeople.ts`. The text of a pressed toggle is bold, and each toggle keeps a hidden bold copy of its text so that pressing it moves nothing.

The form keeps the ids the person chose and works out on each render what it shows and sends: those ids without the disabled names the event did not already have. Pruning in the error handler was passed over because the new session answers only after the handler has run. A save refused with a message that starts with `people:` asks for the session again and tells the person to check who the event is for.

The last editor comes into the form as a property. `CalendarApp` finds the name in the session by the event's `updatedBy`, as the Day view does, so neither reads the log for it.

### Filtering by people

The filter lives in the calendar page, which works out the shown events once and passes them to the views and to the selected day's line, so counts, empty messages and phone dots cannot disagree. The check for unknown ids still uses every event read. Filtering happens in the browser, because a range is small and already held, so changing the filter reads nothing.

`web/src/hooks/usePeopleFilter.ts` keeps the choice in `localStorage` as a list of ids. On every render it drops ids that are unknown or disabled and turns an empty or complete list into Everyone, so a session that is read again takes effect at once. A storage that throws, or a record that cannot be read, is ignored, as for the theme. Without a session there are no names, so the page shows no filter.

`web/src/views/PeopleFilterButton.tsx` draws the phone's button and the sheet it opens. The button takes the rest of its row and cuts a long list of names short, so changing the choice moves nothing.

### The camera day and its two hooks

`web/src/hooks/useCameraDays.ts` reads which dates of the visible range have footage from `/api/camera/days`, and `web/src/hooks/useCameraDay.ts` reads one day's items from `/api/camera/items`. Both go through the API client in `web/src/api/client.ts`, which checks the answer against the shared schemas. The page calls `useCameraDays` once, after `useEvents`, and passes the set of dates to Month, Week and the phone grid, so a mark cannot appear in one view and not in another. The days answer also says whether a feed is configured, so no extra request decides whether the switch and the marks show. Once it says "off", no further request is made, because a feed is set when the server starts. Once it says "on", a later failed read keeps it on, so the switch does not vanish while the server is unreachable.

`useCameraDay` sorts a failed read into a state the screen has a message for: unreadable, offline or another error. A read that is still out for a new date reports "loading", so the screen never shows the previous day's items under the new date. An answer for an earlier date is dropped.

The Events | Camera choice is state of `CalendarPage` and is not in the address. The date is shared, so the day arrows move both. The choice shows only while the feed is on, so a feed that is off ignores it. `web/src/views/CameraSwitch.tsx` reuses the view selector, which keeps the switch the same size on both sides. On a phone the choice opens the camera day as its own screen. `PageShell` takes a `back` prop for its arrow, and the page tells the app when that screen is open, through `onCameraScreenChange`, so `web/src/editing/CalendarApp.tsx` hides the tab bar that would sit over it.

`web/src/views/CameraDay.tsx` holds the picked item as the file name together with the day, so changing the day clears the pick without an effect. Stepping works on the whole sorted list from `web/src/lib/cameraItems.ts`, and the thumbnail filter is applied only inside `CameraThumbnails`. The page steps through all items, as the change's requirement says, so a step never skips an item that the timeline still draws. The design board says the filter also changes the stepping. That is a known difference, to be decided.

The pure parts are in `web/src/lib/cameraItems.ts`: the order of items, the nearest item to a point on the strip (the earlier on a tie, because the list is sorted and only a closer item replaces the best one), the file path under `/footage`, the grouping by hour and the labels. A time is read from the text of the item's time and never turned into a `Date`, so the camera's local time shows as written. The timeline gives a video a width from its length, and a video of unknown length gets none, so the stylesheet's minimum width applies. The now line shows only when the date is today.

The camera day uses the keys itself: Left and Right step, and Space plays or pauses. It leaves them alone when the key comes from a control that uses it, such as the video's own controls, a button or the filter's radios, so a keyboard user is not surprised.

### Grid for the month, lists for week and day

Month is an ARIA grid (rows, gridcells and arrow-key movement) because it is a two-dimensional table of days. Only one cell is in the tab order at a time (roving tabindex), so Tab leaves the grid in one step and arrows move inside it. Arrow keys, Home, End and Enter are handled only when the cell itself has focus, so events inside a cell keep their own keys. Week uses one list per day and Day uses one list, because a list gives a screen reader the item count with no extra work. The Day view shows a text for an empty day, and the Week view shows one text for an empty week, instead of a blank space.

### Status handling

Until the first successful read the page shows a status line in place of the view. After that the view stays, and a range with nothing to show is drawn as unread, with no count and no empty message. When the server answers with an error the page shows an alert with a Retry button, and a later failed read keeps the events already shown.

While a range with nothing to show loads after the first success, the page lays a bar over the top edge of the calendar area. The bar is out of the page flow, so nothing moves, and it holds visually hidden text in a `status` role. A CSS animation delay, the `--loading-delay` token, keeps it invisible for about 300 ms, so a fast answer on a home network does not become a new flicker. It is hidden with opacity, because `visibility` would hide the text from a screen reader too. A background read of a remembered range shows no indicator. A status line in the flow was passed over because it pushes the view down, and a header label because the phone header can wrap.

The form and the delete dialog map 409 to a stale message, 429 to a try-again message and anything else to a "Couldn't save" or "Couldn't delete" message, and they stay open on any failure. After a 409 the form reads the change log once to name who changed the event.

Keeping the input after a failure means a rate limit costs nothing but a second press.

### The end in the form

`web/src/editing/validateForm.ts` sends the end the fields say and derives none. An empty end field sends no end, and an end date sends 23:59 of that day. A start moved past the end is refused with a message and nothing is moved for the person, because the fields are independent and a silent move would save a time nobody chose.

`whenValuesOf` in the same file says what the fields hold when an event is opened, and the form and the "nothing changed" check both use it. A field that still says that keeps the stored instant, which keeps the right pass of an hour that clocks repeat. A newly typed end after a start in the second pass is counted from that start. An event with a stored time zone whose date and time fields are all unchanged sends its stored start, end and zone.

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

The camera parts were read from the code in `web/src/views/`, `web/src/hooks/` and `web/src/lib/cameraItems.ts`. Unchecked: nothing was compared in a browser against the design files at 1440, 768 and 390 px, because the design review comes in a later task of this change. Unchecked: the real camera and a real Raspberry Pi. Unchecked: playing a real video in a real browser.
