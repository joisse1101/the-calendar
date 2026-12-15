# Change log design

## Current design

This section says where the editor name in the log comes from, how the log is stored and how the screens read it, with the reasons. For what a visitor sees, see the [overview](overview.md).

### The name comes from the device

The server takes the editor name from the registered device that sent the write. The page sends no name, and an `editor` field in a request body is ignored, because a name the client sends cannot be trusted. Names are validated when an admin adds them, see the [calendar server design](../calendar-server/design.md#editor-name).

### The log stores parts, not sentences

Each log row holds the id of the editor's name, the action (added, edited or removed), the event title and the time. The server looks the name up when it reads the log, so each name is stored once, see the [calendar server design](../calendar-server/design.md#names-and-devices-are-stored-once). The row is written in the same transaction as the event write, so the log and the event never disagree. The title is copied when the row is written, so an entry for a removed event still reads correctly. The client builds the row "name added title" when it draws the list, so changing the wording never needs a data change.

### Reading the log

GET `/api/change-log` returns entries with id, eventId, editor, action, eventTitle and at, newest first. It takes a limit, which is 50 by default and at most 200, and an optional before value to page back.

### The page shows the name and never sends it with a write

`web/src/settings/ProfileControl.tsx` shows "This device" and the name from the session in the header on a tablet and a desktop, and Settings shows it on a phone. It is placed through the account slot of the page shell, which `web/src/editing/CalendarApp.tsx` fills. A change of name goes through `PATCH /api/me` from Settings, see the [Settings design](../settings/design.md#the-session-is-replaced-from-the-answer), and no write of an event carries a name. The browser stores no name; the people filter keeps only name ids, see the [calendar views design](../calendar-views/design.md#filtering-by-people).

### Refresh after every write

The hook in `web/src/hooks/useChangeLog.ts` fetches the log. `web/src/editing/CalendarApp.tsx` fetches 50 entries for the list and reloads them after each successful write, so the server stays the one source of order. Adding the entry locally was passed over because it could drift from the server. The cost is one extra request per write, which is acceptable at this size.

### One list for the panel and the tab

`web/src/editing/ChangeList.tsx` renders a `ul` with one `li` per entry, as text only, so a name cannot inject markup. It also holds the loading, offline, error and empty states. `web/src/editing/RecentChanges.tsx` puts it in the side panel and `web/src/editing/ChangesTab.tsx` puts it in the phone's Changes tab, and both use the same fetched entries, so ordering and wording are fixed in one place. A separate board with more entries was removed because the design keeps the list always in view.

The wording of the time is in `web/src/lib/changeTime.ts`, a pure function of the entry's time and the current time, so it can be tested without a clock.

A read that gets no answer shows the offline banner instead of a load error. On the Changes tab the page's own banner sits right above the list, so the list does not repeat it.

### Last editor of an event

The server stores the name id of the last editor on the event (`updatedBy`) and answers it with each event, see the [server design](../calendar-server/design.md). The day view and `CalendarApp` find that id among the session's names, disabled ones included, and draw the name as an EditorBadge. The other views draw none, because the badge would be a second coloured initial beside the marks of who the event is for. The edit form names the last editor too, which CalendarApp hands to it from the same lookup. An id the session does not list yet shows nothing, and `useUnknownNames` asks for the session again so the name appears.

This replaced a hook that read the change log, with older pages when the 50 newest entries did not mention an event. A series needs the editor of each date, which a log with one row per action against the series cannot give, and the stored id needs no extra reads and has no limit on how old the change is. The hook and its paging were removed.

### Wording for part of a series

A change or delete of a series is one row against the series id, with a scope (`one`, `following` or `all`) and the occurrence date, both null for an event that does not repeat. `ChangeList` ends such a row with "(this event, 12 Dec)", "(this and following, 12 Dec)" or "(all events)", the date as the app's other short dates. The new record that `one` or `following` makes gets no row of its own, so one action is one line.

### The name never limits which events

A device's name decides whether it reaches the calendar at all and whether it is an admin, see the [device access design](../device-access/design.md). No route or query limits which events a registered name may change. A test has one name edit an event that another added and expects success. This is written down so later changes do not start to depend on the author of an event.

## Checked and unchecked

Checked against the code and tests in `web/src/` and the server. Unchecked: real-browser layout. Unchecked: phone layout, which belongs to change E. Unchecked: the effect of misleading names, since a name can be any text. Unchecked: abuse limits, because there is no rate limit specific to the log.
