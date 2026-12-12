# Calendar views

The web app shows events in a month, a week and a day view, and lets anyone add, edit and delete an event. This page says what a visitor sees and does in each screen. The code sits in `web/src/views/` and `web/src/editing/`.

| I want to | Do this |
| --- | --- |
| See a whole month | Choose Month in the view selector, see [The three views](#the-three-views) |
| See one week or one day | Choose Week or Day, see [The three views](#the-three-views) |
| Move to another period | Use Previous, Next or Today, see [Toolbar](#toolbar) |
| Add an event | Press New event, or the Add button of a day, see [Add or edit an event](#add-or-edit-an-event) |
| Change an event | Select the event, edit the form and press Save, see [Add or edit an event](#add-or-edit-an-event) |
| Delete an event | Open the event, press Delete and confirm, see [Delete an event](#delete-an-event) |
| Understand a failure message | See [When something goes wrong](#when-something-goes-wrong) |
| Understand how it is built | Read the [design](design.md) |

## Toolbar

The toolbar at the top holds the view selector (Month, Week, Day), the buttons Previous, Today and Next, the name of the period shown, and the New event button. A Recent changes panel sits beside the views at tablet and desktop width. On a phone the toolbar leaves out the view selector, because the phone shows a week strip instead, see [Responsive layout](../responsive-layout/overview.md#on-a-phone). Previous and Next move by one month, one week or one day, depending on the view. Today jumps back to the current date.

## The three views

All three views show the same events for the period on screen, so a change made in one is visible in the others.

Month shows a grid of days with each day's events inside its cell. On a tablet the cell leaves out the editor badge to save room. Arrow keys move between days, Home and End jump to the start or end of the week row, and Enter selects the day. Selecting a day makes it the current date.

Week shows one list of events per day, each with an Add button, and a date button that selects the day. A day with no events says "No events".

Day shows the events of one date in a list with their times. A day with no events says "No events on this day", and an Add event button sits below the list.

While events load the page shows "Loading events…". When loading fails it shows an alert with the reason and a Retry button.

## Add or edit an event

New event, an Add button or an Add event button opens a form for the chosen day, starting at 09:00 and ending an hour later. Selecting an existing event opens the same form with its values. The form has a title, a category, a start, an end and an All day box.

The form checks the input before it sends anything. A title is required, a start and an end are required, and the end must not be before the start. Each message appears next to its field. Save shows "Saving…" while the request runs. After a save the form closes and the views reload. Cancel and Escape close the form without saving.

## Delete an event

The edit form has a Delete button. It opens a question that names the event and asks to confirm. While the request runs the dialog shows "Deleting…". After success the dialog closes and the views reload.

## When something goes wrong

Every message keeps the form or dialog open, so nothing typed is lost.

- Someone else changed the event first: the form says the event changed and keeps your input, with a Reload event button that replaces the form with the saved copy. A delete says the event changed and offers Reload.
- Too many requests: the message says to try again shortly.
- Any other failure: the message says the save or delete failed and to try again.

## Who is shown as the editor

Every write carries an editor name. It is the name chosen in the "Editing as" picker in the page header, which the browser remembers under the key calendar-editor-name. The edit form shows "Last edited by" with an EditorBadge for the event's newest editor. See the [change log overview](../change-log/overview.md).

## Checked and unchecked

Checked by the tests in `web/src/views/` and `web/src/editing/`, which run under jsdom (a simulated browser) against an in-memory fake of the API. Unchecked: the screens against the real server in a real browser, and the keyboard behaviour in real browsers. Unchecked: the layouts in a real phone or tablet browser, see the [responsive layout overview](../responsive-layout/overview.md).
