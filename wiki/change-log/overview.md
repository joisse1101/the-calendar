# Change log

The calendar keeps a log of who added, edited or removed an event, and shows the newest entries beside the calendar. This page says how to set the name you edit under and how to see what changed. The code sits in `web/src/editing/` and `web/src/lib/editor.ts`.

| I want to | Do this |
| --- | --- |
| Set the name my changes appear under | Open "Editing as" in the page header and pick or type a name, see [Editing as](#editing-as) |
| See the latest changes | Look at the Recent changes panel, or the Changes tab on a phone, see [Recent changes](#recent-changes) |
| See who last edited an event | Look at the badge on the event, see [Last edited by](#last-edited-by) |
| Know whether the name protects anything | It does not, see [The name is only a label](#the-name-is-only-a-label) |
| Understand how it is built | Read the [design](design.md) |

## Editing as

The page header has an "Editing as" button that shows your name. Pressing it opens a menu (a bottom sheet on a phone) that lists four sample people, marks the current one and has an "Another name" field with a "Use this name" button. Picking or entering a name closes the menu, and the name is used for every add, edit and delete you make from then on. Escape or a click outside closes it without changing anything.

A name must have between 1 and 60 characters once spaces at both ends are removed. The browser remembers the name on this device, so it is still there after a reload. If you never choose a name, changes appear under "Alice Doe", which the button already shows.

## Recent changes

The list holds the 50 newest changes, newest first. On a desktop it is a panel beside the calendar, on a tablet the panel sits under the calendar, and on a phone it is the Changes tab at `/changes`. On a wider screen `/changes` shows the calendar with the panel. There is no way to see older changes.

Each row shows the editor's badge, then the first name, the verb added, edited or removed in its own colour, and the event title, such as "Carol removed Old standup". Under it is the time: "Just now", "10 min ago", "2 h ago", "Yesterday, 16:42", a weekday such as "Mon, 08:20" within the last week, or a date such as "4 Dec, 08:20". The list updates after each change you make, so your own entry appears at the top. The times are worked out when the page draws the list and do not tick while you wait.

With no changes the list says "No changes yet. Add, edit or delete an event and it shows up here." When the server cannot be reached it shows the offline message with Retry, see [calendar views](../calendar-views/overview.md#when-the-server-cannot-be-reached).

## Last edited by

The month and week views mark each event with the badge of whoever last changed it, taken from the newest log entry for that event, and the Day view also says "Last changed by" with the first name. The event form does not show it; it shows "Saving as" with your own name.

## The name is only a label

Nobody signs in, so the name proves nothing. Anyone can type any name, including one that belongs to someone else, so an entry can be misleading. The name never decides who may change an event: a person named carol can edit an event that alice added, and the server allows it. Names are shown as plain text.

## Checked and unchecked

Checked by the tests in `web/src/editing/`, `web/src/lib/` and the server, which run against an in-memory fake or a test database. Unchecked: the screens in a real browser against the real server. Unchecked: the layouts in a real phone or tablet browser, see the [responsive layout overview](../responsive-layout/overview.md). Unchecked: abuse by many requests, because the log has no rate limit of its own.
