# Change log

The calendar keeps a log of who added, edited or removed an event, and shows the newest entries beside the calendar. This page says which name a change is saved under and how to see what changed. The code sits in `web/src/editing/` and the server.

| I want to | Do this |
| --- | --- |
| Know which name my changes appear under | Look for "This device" in the header, or open Settings, see [The name on your changes](#the-name-on-your-changes) |
| See the latest changes | Look at the Recent changes panel, or the Changes tab on a phone, see [Recent changes](#recent-changes) |
| See who last edited an event | Look at the event in the Day view, or open it, see [Last edited by](#last-edited-by) |
| Know what the name controls | See [What the name controls](#what-the-name-controls) |
| Understand how it is built | Read the [design](design.md) |

## The name on your changes

Each device is registered to one name by an admin, and every add, edit and delete from it is saved under that name. The header shows it as "This device". The person can change their own name in [Settings](../settings/overview.md#change-your-name), and the change list then shows the new name at once. On a phone Settings is a tab and not the header. See [device access](../device-access/overview.md).

## Recent changes

The list holds the 50 newest changes, newest first. On a desktop it is a panel beside the calendar, on a tablet the panel sits under the calendar, and on a phone it is the Changes tab at `/changes`. On a wider screen `/changes` shows the calendar with the panel. There is no way to see older changes.

Each row shows the editor's badge, then the first name, the verb added, edited or removed in its own colour, and the event title, such as "Carol removed Old standup". A change to a repeating series is one row that ends with the part it was for: "alice edited Pottery class (this event, 12 Dec)", "(this and following, 12 Dec)" or "(all events)". The date is the occurrence the person opened. A change to an event that does not repeat has no ending. Under it is the time: "Just now", "10 min ago", "2 h ago", "Yesterday, 16:42", a weekday such as "Mon, 08:20" within the last week, or a date such as "4 Dec, 08:20". The list updates after each change you make, so your own entry appears at the top. The times are worked out when the page draws the list and do not tick while you wait.

With no changes the list says "No changes yet. Add, edit or delete an event and it shows up here." When the server cannot be reached it shows the offline message with Retry, see [calendar views](../calendar-views/overview.md#when-the-server-cannot-be-reached).

## Last edited by

The Day view marks each event with the badge of whoever last changed it, taken from the name that last changed it, and says "Last changed by" with the first name. The Month and Week views and the phone's day list show no editor badge, because a second coloured letter would be mistaken for who the event is for. The edit form says "Last changed by" with the first name on its "Saving as" line, also on a phone, which has no Day view. For a repeating series each date names its own last editor, so changing one date names the editor on that date only. It says nothing when the event does not say who changed it, which is true of an event older than the change log.

## Renames

A person can rename their own name, and the server writes an entry for it in the admin log (not in the Recent changes panel), keeping the old and the new name as text, such as "bob to Bobby". Events keep pointing at the name by id, so they show the new name straight away. See the [server reference](../calendar-server/reference.md#colours-and-renaming-yourself).

## What the name controls

The name comes from the registered device, so a visitor cannot type someone else's. Nobody signs in, so it says which device made a change and not who held it.

The name decides whether the device reaches the calendar, because an admin can disable a name, and whether it has the admin page. It never decides which events may be changed: a device named carol can edit an event that alice added. Names are shown as plain text.

## Checked and unchecked

Checked by the tests in `web/src/editing/`, `web/src/lib/` and the server, which run against an in-memory fake or a test database. Unchecked: the screens in a real browser against the real server. Unchecked: the layouts in a real phone or tablet browser, see the [responsive layout overview](../responsive-layout/overview.md). Unchecked: abuse by many requests, because the log has no rate limit of its own.
