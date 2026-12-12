# Change log design

## Current design

This section says how the editor name travels to the log, how the log is stored and how the screens read it, with the reasons. For what a visitor sees, see the [overview](overview.md).

### The name is a body field

The client sends the name as the `editor` field in the JSON body of POST, PUT and DELETE on `/api/events`. A header was passed over because it would add a second way to send the name beside the body the API already defines.

### Validation lives on the server

A shared schema, editorSchema, trims the name and accepts 1 to 60 characters. A missing field becomes "Someone", so older callers keep working. An empty name, a name of only spaces or a name of 61 characters gets a 400 response that names the editor field, and nothing is stored. The picker applies the same 60 limit in the client for fast feedback, but the server is the rule because anyone can send a request without the client.

### The log stores parts, not sentences

Each log row holds the editor, the action (added, edited or removed), the event title and the time. The row is written in the same transaction as the event write, so the log and the event never disagree. The title is copied when the row is written, so an entry for a removed event still reads correctly. The client builds the row "name added title" when it draws the list, so changing the wording never needs a data change.

### Reading the log

GET `/api/change-log` returns entries with id, eventId, editor, action, eventTitle and at, newest first. It takes a limit, which is 50 by default and at most 200, and an optional before value to page back.

### The name is stored in the browser

`web/src/lib/editor.ts` keeps the name in localStorage under the key calendar-editor-name, and falls back to memory when storage is blocked. It exports getEditorName and setEditorName, and enforces the 60 character limit. The menu in `web/src/editing/EditorPicker.tsx` reads and writes through these two functions and is placed in the page header through the editingAs slot, which `web/src/editing/CalendarApp.tsx` fills.

### Refresh after every write

The hook in `web/src/hooks/useChangeLog.ts` fetches the log. `web/src/editing/CalendarApp.tsx` fetches 50 entries for the list and reloads them after each successful write, so the server stays the one source of order. Adding the entry locally was passed over because it could drift from the server. The cost is one extra request per write, which is acceptable at this size.

### One list for the panel and the tab

`web/src/editing/ChangeList.tsx` renders a `ul` with one `li` per entry, as text only, so a name cannot inject markup. It also holds the loading, offline, error and empty states. `web/src/editing/RecentChanges.tsx` puts it in the side panel and `web/src/editing/ChangesTab.tsx` puts it in the phone's Changes tab, and both use the same fetched entries, so ordering and wording are fixed in one place. A separate board with more entries was removed because the design keeps the list always in view.

The wording of the time is in `web/src/lib/changeTime.ts`, a pure function of the entry's time and the current time, so it can be tested without a clock.

A read that gets no answer shows the offline banner instead of a load error. On the Changes tab the page's own banner sits right above the list, so the list does not repeat it.

### Last editor of an event

The newest log entry for an event id names that event's last editor. The hook in `web/src/editing/useLastEditors.ts` finds it for the events on screen, which the calendar page reports to CalendarApp, and the views draw the names as EditorBadges. The event form shows only the name the next save will use.

The 50 entries of the list are not enough once the log is longer, because an event that has not changed for a while falls off them. For a shown event that is not among them, the hook reads older pages of 200 entries with `before`, until every shown event is found, the log ends or 10 pages have been read. It keeps what it has read, so moving between periods or saving does not read a page again, and the reads stay well under the rate limit. If more than 50 changes arrive between two reloads there is a hole in what it kept, so it starts again from the newest page. An event whose newest change is older than the 10 pages shows no badge. A server endpoint for the last editor was passed over because the existing paging is enough at this size.

### The name never decides access

No route, query or check reads the name for access. A test has carol edit an event that alice added and expects success. This is written down so later changes do not start to depend on the name.

## Checked and unchecked

Checked against the code and tests in `web/src/` and the server. Unchecked: real-browser layout. Unchecked: phone layout, which belongs to change E. Unchecked: the effect of misleading names, since a name can be any text. Unchecked: abuse limits, because there is no rate limit specific to the log.
