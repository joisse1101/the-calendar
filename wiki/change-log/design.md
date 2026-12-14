# Change log design

## Current design

This section says where the editor name in the log comes from, how the log is stored and how the screens read it, with the reasons. For what a visitor sees, see the [overview](overview.md).

### The name comes from the device

The server takes the editor name from the registered device that sent the write. The page sends no name, and an `editor` field in a request body is ignored, because a name the client sends cannot be trusted. Names are validated when an admin adds them, see the [calendar server design](../calendar-server/design.md#editor-name).

### The log stores parts, not sentences

Each log row holds the id of the editor's name, the action (added, edited or removed), the event title and the time. The server looks the name up when it reads the log, so each name is stored once, see the [calendar server design](../calendar-server/design.md#names-and-devices-are-stored-once). The row is written in the same transaction as the event write, so the log and the event never disagree. The title is copied when the row is written, so an entry for a removed event still reads correctly. The client builds the row "name added title" when it draws the list, so changing the wording never needs a data change.

### Reading the log

GET `/api/change-log` returns entries with id, eventId, editor, action, eventTitle and at, newest first. It takes a limit, which is 50 by default and at most 200, and an optional before value to page back.

### The page shows the name and never sets it

`web/src/components/DeviceAccount.tsx` shows "This device" and the name from the session, in the header or as a strip on a phone. It is placed through the account slot of the page shell, which `web/src/editing/CalendarApp.tsx` fills. The phone strip also draws the dark mode switch that `CalendarApp` hands to it. The browser stores no name; the people filter keeps only name ids, see the [calendar views design](../calendar-views/design.md#filtering-by-people).

### Refresh after every write

The hook in `web/src/hooks/useChangeLog.ts` fetches the log. `web/src/editing/CalendarApp.tsx` fetches 50 entries for the list and reloads them after each successful write, so the server stays the one source of order. Adding the entry locally was passed over because it could drift from the server. The cost is one extra request per write, which is acceptable at this size.

### One list for the panel and the tab

`web/src/editing/ChangeList.tsx` renders a `ul` with one `li` per entry, as text only, so a name cannot inject markup. It also holds the loading, offline, error and empty states. `web/src/editing/RecentChanges.tsx` puts it in the side panel and `web/src/editing/ChangesTab.tsx` puts it in the phone's Changes tab, and both use the same fetched entries, so ordering and wording are fixed in one place. A separate board with more entries was removed because the design keeps the list always in view.

The wording of the time is in `web/src/lib/changeTime.ts`, a pure function of the entry's time and the current time, so it can be tested without a clock.

A read that gets no answer shows the offline banner instead of a load error. On the Changes tab the page's own banner sits right above the list, so the list does not repeat it.

### Last editor of an event

The newest log entry for an event id names that event's last editor. The hook in `web/src/editing/useLastEditors.ts` finds it for the events on screen, which the calendar page reports to CalendarApp, and the day view draws the names as EditorBadges. The other views draw none, because the badge would be a second coloured initial beside the marks of who the event is for. The edit form names the last editor too, which CalendarApp hands to it from the same map.

The 50 entries of the list are not enough once the log is longer, because an event that has not changed for a while falls off them. For a shown event that is not among them, the hook reads older pages of 200 entries with `before`, until every shown event is found, the log ends or 10 pages have been read. It keeps what it has read, so moving between periods or saving does not read a page again, and the reads stay well under the rate limit. If more than 50 changes arrive between two reloads there is a hole in what it kept, so it starts again from the newest page. An event whose newest change is older than the 10 pages shows no badge. A server endpoint for the last editor was passed over because the existing paging is enough at this size.

### The name never limits which events

A device's name decides whether it reaches the calendar at all and whether it is an admin, see the [device access design](../device-access/design.md). No route or query limits which events a registered name may change. A test has one name edit an event that another added and expects success. This is written down so later changes do not start to depend on the author of an event.

## Checked and unchecked

Checked against the code and tests in `web/src/` and the server. Unchecked: real-browser layout. Unchecked: phone layout, which belongs to change E. Unchecked: the effect of misleading names, since a name can be any text. Unchecked: abuse limits, because there is no rate limit specific to the log.
