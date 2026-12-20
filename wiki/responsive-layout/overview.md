# Responsive layout

The calendar page changes its layout with the width of the screen, so the same events and the same controls work on a desktop, a tablet and a phone. This page says which widths there are, which routes the page has and what shows where. The code sits in `web/src/views/`, `web/src/components/`, `web/src/editing/` and `web/src/admin/`.

| I want to | Do this |
| --- | --- |
| Know which layout I get at my width | See [Widths](#widths) |
| Open the change log on a phone | Tap the Changes tab, see [Routes](#routes) |
| Reload or share a page and keep the date and view | Copy the address, see [Routes](#routes) |
| See which parts show at my width | See [What shows where](#what-shows-where) |
| Pick a day on a phone | Tap it in the day grid, see [On a phone](#on-a-phone) |
| Switch between light and dark | Use the switch in Settings, see [Dark mode](#dark-mode) |
| Change my name or colour | Open Settings, see [Settings](../settings/overview.md) |
| Know what the page does with no events, no connection or a clash | See [Empty, offline and clash states](#empty-offline-and-clash-states) |
| Understand how it is built | Read the [design](design.md) |

## Widths

A screen up to 639 px wide counts as a phone, 640 to 1023 px as a tablet, and 1024 px and wider as a desktop.

## Routes

The page has four routes. The address `/` is the calendar, `/changes` is the change log, `/settings` is Settings and `/admin` is the admin page. Any other address opens the calendar. Only an admin's device gets the admin page; a member who opens `/admin` gets the calendar, and the address becomes `/`. The date and the view stay in the address after the question mark, so a reload shows the same period. On a phone `/changes` is the Changes tab, which the tab bar opens. On a phone `/settings` is the Settings screen, which the Settings tab opens. At tablet and desktop width `/changes` shows the calendar with its Recent changes panel, and `/settings` shows the calendar, because Settings opens there as a dialog from the header.

## What shows where

Every width shows the same events, because one page holds the same data and only the layout changes. The table says which parts show at each width.

| Part | Phone | Tablet | Desktop |
| --- | --- | --- | --- |
| View selector | Month and Week, under the header | Month, Week and Day, in the header | Month, Week and Day, in the header |
| Month grid | hidden | shown | shown |
| Day grid with bars and dots, and day list | shown | hidden | hidden |
| Tab bar | shown | hidden | hidden |
| Recent changes panel | hidden (the Changes tab) | under the calendar | beside the calendar |
| Profile control ("This device" and the name) | hidden | in the header | in the header |
| Settings entry | the Settings tab | the profile control | the profile control |
| People filter | "Showing" button that opens a sheet | "Showing" choice above the selected day | "Showing" choice above the selected day |
| Events \| Camera switch (only when a camera feed is set up) | under the selected day in the day list | in the Day view, beside the "Showing" choice | in the Day view, beside the "Showing" choice |
| Camera day | its own screen with a back arrow and no tab bar | in the Day view, in place of the events | in the Day view, in place of the events |
| Camera marks and their key line (only when a camera feed is set up) | on the day grid, key line above it | in Month and Week, key line above them | in Month and Week, key line above them |

Assumed: this table matches the Who sees what board, which is not supplied. It matches what the page does today.

## On a phone

The header holds the period title, Previous, Next and Today. A week is titled without its year, such as "7 to 13 Dec". Nothing sits under the header, because the device's name, the dark mode switch and the way to the admin page are in Settings, which is the third tab of the tab bar, see [Settings](../settings/overview.md).

The Calendar tab starts with a Month or Week choice and a "Showing: <names>" button with the marks of the chosen people. The button opens a "Whose calendar" sheet, see [Show only some people](../calendar-views/overview.md#show-only-some-people). Below them is a day grid: the whole weeks of the month, or one row for the week. Each day shows its number, and an event over several days is a bar across its days with the initials of who it is for, or the group icon, and its title. A week holds at most two bars over one day. Every other event, a third one over several days included, is a dot in the colour of who it is for. A dot is split between the colours of several people and drawn long for Everyone, and "+N" counts the events that have no room. Today's number is filled and the chosen day is outlined. A tap on a bar picks the day under it. A screen reader hears how many events a day has, who they are for, and the title and "day n of m" of each event over several days. A wider screen's day view shows as the month on a phone, and returns as the day view when the screen widens.

Tapping a day lists its events under the grid, under the date and the event count: events over several days first, then all-day events, then timed events by start time. Each shows its marks, its time and the names, then the title. The time reads like "10:00 to 11:00", or "All day, day 2 of 3". A day with no events says "Nothing planned for this day.". The button at the foot, such as "Add event on 12 Dec", adds an event on the chosen day. It and the tab bar stay in place while the page scrolls, and the page leaves room for them so nothing stays covered.

When a camera feed is set up, an Events | Camera switch sits under the date and the event count. Choosing Camera opens the camera day as a screen of its own, see [Camera](../calendar-views/overview.md#camera). Its header has a back arrow named "Back to the calendar" at the left, then the short date, Previous, Next and Today, and Previous and Next move by one day. The tab bar and the add button are not shown there, and the back arrow returns to the calendar with Events chosen. The timeline, the viewer and the thumbnails are stacked in that order, the timeline axis is labelled every sixth hour, and the hint about the arrow keys is left out.

The Changes tab shows "Recent changes" as its title and the change list. The Settings tab shows the Settings screen, or for an admin first a menu with "My Account" and "Admin".

Tapping an event or the add button opens the event form as a sheet that slides up from the bottom. The "Showing" button opens its sheet the same way. A sheet closes with Escape or its own button, Cancel on the form and "Done" on the filter, and focus goes back to the control that opened it.

## The event form at each width

The form has the same fields at every width, see [Add or edit an event](../calendar-views/overview.md#add-or-edit-an-event): the choice of what a change applies to for a date of a repeating series, the Title, the "All day" switch, the date and time fields, "Repeats" with its custom box and its line in words, and "Who is it for". On a phone it is a sheet that scrolls with the screen. On a tablet and a desktop it is a dialog of a fixed width, and a form that is taller than the screen, such as one with the custom box open, scrolls inside the dialog instead of leaving the screen.

The number fields, the unit and monthly choices, the end date, the weekday toggles and the radio choices of "Ends" are at least 44 px tall on touch screens. The seven weekday toggles share a row where they fit and wrap to a second row where they do not, so the sheet never scrolls sideways. The line that says the rule in words keeps one line of height while it is empty, so no field moves when "Does not repeat" is chosen or a number is typed. The phone's Delete button is labelled "Delete", and it asks the same question as the wider "Delete event", with the sentence for the chosen part of a series.

Unchecked: the form at 320, 390 and 768 px and at desktop width in a real browser, with the custom box open and the weekday toggles wrapped.

## The admin page

Only admins see this page. It has no tab bar and no dark mode control, and uses the chosen theme. On a tablet and a desktop its header holds the profile control, which opens the Settings dialog at once. A phone's admin page has no way into Settings. What it does is described in [Device access](../device-access/overview.md#the-admin-page).

| Part | Phone | Tablet | Desktop |
| --- | --- | --- | --- |
| Header | "Admin" and a "Calendar" link | brand, "Admin", "Back to calendar" and the profile control | brand, "Admin", "Back to calendar" and the profile control |
| Names, actions and log | Names, Actions and Log tabs | Names, Actions and Log tabs in one centred column | all shown, the actions and log beside the names |
| "Register a device" and "Add new name" | bottom sheets | dialogs | dialogs |

## Dark mode

The only control for the dark theme is the "Dark mode" switch in Settings, in the Settings screen on a phone and in the Settings dialog on a tablet and a desktop. No header and no tab holds one. Every screen uses the chosen theme, and the choice is remembered in the browser.

## On a tablet

The "Showing" choice, the month grid and the Recent changes panel show as on a desktop, with the panel under the calendar, and month cells pack the marks closer to fit. The day view still shows who last changed each event, on a second line under the time, the event and who it is for at 768 px, as the design draws it. A title that does not fit in a cell is cut short with "...", and selecting the event shows the full text.

## Empty, offline and clash states

These three states behave the same at every width. On a phone the clash state shows inside the form's bottom sheet.

### No events

A day with no events says "Nothing planned for this day.", and on a desktop or tablet the week view says "Nothing planned this week.". There is no page-wide empty message. On a phone the footer button is the only add control beside the message.

### Offline

When a read fails because the server cannot be reached, the header says "Refresh failed" and a banner says "Can't reach the server. What you see may be out of date." with a Retry button. If events were loaded earlier they stay on screen. For a period that was never read, such as after a failed first read or a move to another month while offline, the grid or day view and the add control stay, with no events, no event count and no "Nothing planned" message. The add, save and delete controls stay usable, and a write that cannot reach the server fails with its own message and keeps what was typed. The person can press Retry, or wait: when the browser reports that the network is back, the page reads again by itself. A successful read removes the message and refreshes the events. A server answer that is an error, such as 500, is not treated as offline and keeps the "Could not load events" message with Retry.

### A clash on save

When someone else saved the event first, the form stays open with the person's text and says who changed the event and when. The person can press "Reload their version" to see the latest saved event in the form. Their own earlier text then shows under the form as read-only lines so they can copy what they need, and it stays until the form closes. They edit the reloaded event and save again, which works if nobody changed it again. If someone changes it again, the same steps repeat and the earlier text shown is the newest draft. If someone deleted the event, the message says so, no reload is offered, Save event is disabled and Cancel closes the form. The Reload button is at least 44 px on touch screens.

## Touch screens

Where the main pointer is a finger, buttons, tabs, days and form fields are at least 44 px tall and wide. The page never scrolls sideways down to a width of 320 px, where the month title stays on one line.

## Checked and unchecked

Checked by the tests in `web/src/views/`, `web/src/components/`, `web/src/styles/`, `web/src/editing/` and `web/src/admin/`, which run under jsdom (a simulated browser) with a mocked screen width and server.

Checked once by a script in Chrome at 390 and 320 px with touch emulation: the phone layout in the month, week, sheet, Changes and dark states, compared by eye with the design canvas at 390 px, with no sideways scroll and no button, link or field under 44 px on the month screen.

Checked once in headless Chrome at 390 px, with the built stylesheet and mock data in the light theme: the phone month with its bars and dots. Unchecked: the bars in the dark theme and in the phone's week view in a real browser.

Unchecked: the "Showing" choice, the "Showing" button and its sheet in any real browser, also at 320 px. The Chrome check above was made before they were built.

Unchecked: the layout on a real phone or tablet, browsers other than Chrome, and the admin page in any real browser.

Unchecked: the camera day and the camera marks at 1440, 768 and 390 px. Nothing was compared in a browser against the design files, because the design review comes in a later task of this change. Unchecked: the real camera and a real Raspberry Pi, and playing a real video in a real browser.
