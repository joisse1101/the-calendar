# Change log

The calendar keeps a log of who added, edited or removed an event, and shows the newest entries beside the calendar. This page says how to set the name you edit under and how to see what changed. The code sits in `web/src/editing/` and `web/src/lib/editor.ts`.

| I want to | Do this |
| --- | --- |
| Set the name my changes appear under | Open "Editing as" in the page header, type a name and press "Use this name", see [Editing as](#editing-as) |
| See the latest changes | Look at the Recent changes panel beside the calendar, see [Recent changes](#recent-changes) |
| See more than the latest changes | Press "See what changed", see [See what changed](#see-what-changed) |
| See who last edited an event | Open the event, see "Last edited by" in the form, see [Last edited by](#last-edited-by) |
| Know whether the name protects anything | It does not, see [The name is only a label](#the-name-is-only-a-label) |
| Understand how it is built | Read the [design](design.md) |

## Editing as

The page header shows a button that reads "Editing as: " followed by your name. Pressing it opens a small dialog (a bottom sheet on a phone) with a field called "Your name", a Close button and a "Use this name" button. The new name is used for every add, edit and delete you make from then on. Escape, Close or a click outside the dialog closes it without changing anything.

The name must have between 1 and 60 characters once spaces at both ends are removed. The browser remembers the name on this device, so it is still there after a reload. If you never set a name, changes appear under "Someone".

## Recent changes

The Recent changes panel sits beside the calendar at tablet and desktop width and lists the 10 newest entries, newest first. Each entry reads like "alice added Team lunch" or "bob removed Dentist", with the verb added, edited or removed. The panel updates after each change you make, so your own entry appears at the top. On a phone the panel is hidden, and the Changes tab at the bottom opens the full board at `/changes`.

## See what changed

The "See what changed" button in the panel opens a board with up to 200 of the newest entries in the same wording. The "Back to calendar" button returns to the views.

## Last edited by

When you open an existing event, the form shows "Last edited by" with a badge holding the name from the newest log entry for that event. A new event has no such line.

## The name is only a label

Nobody signs in, so the name proves nothing. Anyone can type any name, including one that belongs to someone else, so an entry can be misleading. The name never decides who may change an event: a person named carol can edit an event that alice added, and the server allows it. Names are shown as plain text.

## Checked and unchecked

Checked by the tests in `web/src/editing/`, `web/src/lib/` and the server, which run against an in-memory fake or a test database. Unchecked: the screens in a real browser against the real server. Unchecked: the layouts in a real phone or tablet browser, see the [responsive layout overview](../responsive-layout/overview.md). Unchecked: abuse by many requests, because the log has no rate limit of its own.
