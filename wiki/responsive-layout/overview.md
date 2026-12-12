# Responsive layout

The calendar page changes its layout with the width of the screen, so the same events and the same controls work on a desktop, a tablet and a phone. This page says which widths there are, which routes the page has and what shows where. The code sits in `web/src/views/`, `web/src/components/` and `web/src/editing/`.

| I want to | Do this |
| --- | --- |
| Know which layout I get at my width | See [Widths](#widths) |
| Open the change log on a phone | Tap the Changes tab, see [Routes](#routes) |
| Reload or share a page and keep the date and view | Copy the address, see [Routes](#routes) |
| See which parts show at my width | See [What shows where](#what-shows-where) |
| Pick a day on a phone | Tap it in the strip, see [On a phone](#on-a-phone) |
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

The month grid and the side panel show as on a desktop, but month cells leave out the editor badge to save room. The badge still shows in the event form as "Last edited by".

## Touch screens

Where the main pointer is a finger, buttons, tabs, strip days and form fields are at least 44 px tall and wide. The page never scrolls sideways down to a width of 320 px.

## Checked and unchecked

Checked by the tests in `web/src/views/`, `web/src/components/` and `web/src/styles/`, which run under jsdom (a simulated browser) with a mocked screen width. Unchecked: the layout in a real phone or tablet browser, because jsdom does not lay out the page. Unchecked: the 320 px width by hand. Unchecked: the comparison with the design boards, which are not supplied.
