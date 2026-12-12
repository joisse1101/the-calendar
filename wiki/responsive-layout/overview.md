# Responsive layout

The calendar page changes its layout with the width of the screen, so the same events and the same controls work on a desktop, a tablet and a phone. This page says which widths there are, which routes the page has and what shows where. The code sits in `web/src/views/`, `web/src/components/` and `web/src/editing/`.

| I want to | Do this |
| --- | --- |
| Know which layout I get at my width | See [Widths](#widths) |
| Open the change log on a phone | Tap the Changes tab, see [Routes](#routes) |
| Reload or share a page and keep the date and view | Copy the address, see [Routes](#routes) |
| See which parts show at my width | See [What shows where](#what-shows-where) |
| Pick a day on a phone | Tap it in the strip, see [On a phone](#on-a-phone) |
| Know what the page does with no events, no connection or a clash | See [Empty, offline and clash states](#empty-offline-and-clash-states) |
| Understand how it is built | Read the [design](design.md) |

## Widths

A screen up to 599 px wide counts as a phone, 600 to 1023 px as a tablet, and 1024 px and wider as a desktop. Assumed: these edges are ours, because the design boards fix only 768 and 390 px.

## Routes

The page has two routes. The address `/` is the calendar and `/changes` is the full change log. Any other address opens the calendar. The date and the view stay in the address after the question mark, so a reload shows the same period. On a phone the Changes tab at the bottom opens `/changes`, and the Calendar tab goes back to `/`. At tablet and desktop width the Recent changes panel sits beside the views, and its "See what changed" button opens `/changes` too.

## What shows where

Every width shows the same events, because one page holds the same data and only the layout changes. The table says which parts show at each width.

| Part | Phone | Tablet | Desktop |
| --- | --- | --- | --- |
| View selector in the toolbar | hidden | shown | shown |
| Month grid | hidden | shown | shown |
| Week strip and day list | shown | hidden | hidden |
| Tab bar | shown | hidden | hidden |
| Recent changes panel | hidden | shown | shown |
| Colour legend | shown | shown | shown |
| Editor badge in month cells | hidden | hidden | shown |
| "Editing as" control | shown | shown | shown |

Assumed: this table matches the Who sees what board, which is not supplied. It matches what the page does today.

## On a phone

The Calendar tab shows the days of the selected week as a strip. Tapping a day lists that day's events in time order below the strip. A day with no events says "No events", and an "Add event" button sits under the list. Previous week and Next week move the strip, and Today returns to the current week. The legend is always visible under the page. The tab bar stays at the bottom, and the page leaves room for it so nothing is covered.

Tapping an event or the add button opens the event form as a sheet that slides up from the bottom. The "Editing as" control also opens as a sheet. A sheet closes with its Close button or Escape, and focus goes back to the control that opened it.

## On a tablet

The month grid and the side panel show as on a desktop, but month cells leave out the editor badge to save room. The badge still shows in the event form as "Last edited by". At every width above phone, a month cell shows each event's time, title and category on separate lines, and a line that does not fit is cut short with "...". Selecting the event shows the full text.

## Empty, offline and clash states

These three states look the same at every width. On a phone the clash state shows inside the form's bottom sheet.

### No events

When the shown range has no events, the page says "No events yet" and offers an "Add an event" button. The person can press it to open the new event form, or move to another period. The message never shows together with an offline or error message.

### Offline

When a read fails because the server cannot be reached, the page shows "You are offline" with a Retry button. The reason for the disabled controls is in the same message: "Changes cannot be saved until the connection returns." If events were loaded earlier they stay on screen, and if the first read failed the page shows no events and not the empty message. While offline, the "New event", "Add event" and "Add an event" buttons, the form's Save and Delete buttons and the delete confirmation are disabled, and Cancel still works. The person can press Retry, or wait: when the browser reports that the network is back, the page reads again by itself. A successful read removes the message, refreshes the events and enables the buttons. A server answer that is an error, such as 500, is not treated as offline and keeps the "Could not load events" message with Retry.

### A clash on save

When someone else saved the event first, the form stays open with the person's text and says that the event changed. The person can press "Reload their version" to see the latest saved event in the form. Their own earlier text then shows under the form as read-only lines so they can copy what they need, and it stays until the form closes. They edit the reloaded event and save again, which works if nobody changed it again. If someone changes it again, the same steps repeat and the earlier text shown is the newest draft. If someone deleted the event, the message says so, no reload is offered, Save is disabled and Cancel closes the form. The Reload button is at least 44 px on touch screens.

## Touch screens

Where the main pointer is a finger, buttons, tabs, strip days and form fields are at least 44 px tall and wide. The page never scrolls sideways down to a width of 320 px.

## Checked and unchecked

Checked by the tests in `web/src/views/`, `web/src/components/`, `web/src/styles/` and `web/src/editing/shellStates.test.tsx`, which run under jsdom (a simulated browser) with a mocked screen width and server.

Checked once by hand-driven browser scripts in the running app, with Chromium at 1280, 768 and 390 px and touch emulation on the two smaller widths:

- adding, editing and deleting an event, and seeing each change in the log
- a stopped server, the disabled controls and recovery with Retry
- a clash between two tabs, including a deleted event
- 320 px in the light and dark themes, with no sideways scroll and no touch target under 44 px

Unchecked: the layout on a real phone or tablet, and browsers other than Chromium. Unchecked: the comparison with the design boards, which are not supplied.

Known limit: the offline message and Retry belong to the calendar view. When the server is unreachable, the phone Changes tab shows "Could not load the changes." with its own retry button.
