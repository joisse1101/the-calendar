# Calendar views

The web app shows events in a month, a week and a day view, and lets every registered device add, edit and delete an event, see [device access](../device-access/overview.md). This page says what a visitor sees and does in each screen. The code sits in `web/src/views/` and `web/src/editing/`.

| I want to | Do this |
| --- | --- |
| See a whole month | Choose Month in the view selector, see [The three views](#the-three-views) |
| See one week or one day | Choose Week or Day, see [The three views](#the-three-views) |
| Follow an event over several days | Look for its bar, or "day n of m", see [Events over several days](#events-over-several-days) |
| Tell who an event is for | Look at its colour and marks, see [Who an event is for](#who-an-event-is-for) |
| Say who an event is for | Use "Who is it for" in the form, see [Choose who it is for](#choose-who-it-is-for) |
| See only some people's events | Use "Showing", see [Show only some people](#show-only-some-people) |
| Move to another period | Use Previous, Next or Today, see [Header](#header) |
| Add an event | Press Add event, see [Add or edit an event](#add-or-edit-an-event) |
| Change an event | Select the event, edit the form and press "Save event", see [Add or edit an event](#add-or-edit-an-event) |
| Delete an event | Open the event, press Delete and confirm, see [Delete an event](#delete-an-event) |
| Understand a failure message | See [When something goes wrong](#when-something-goes-wrong) |
| Understand how it is built | Read the [design](design.md) |

## Header

The header at the top holds the name The Calendar, the Previous and Next arrows, the name of the period shown (such as "December 2026", "7 to 13 Dec 2026" or "12 December 2026"), Today, the view selector (Month, Week, Day), the "Admin" link (on an admin's device), "This device" with the device's name, the dark mode button and the Add event button. On a phone the name, a "Dark" switch and the link sit in a strip below the header. A Recent changes panel sits beside the views on a desktop and under them on a tablet. On a phone the header leaves out the view selector and Add event, because the phone has its own Month or Week choice and add button below the header, see [Responsive layout](../responsive-layout/overview.md#on-a-phone). Previous and Next move by one month, one week or one day, depending on the view. Today jumps back to the current date.

## The three views

All three views show the same events for the period on screen, so a change made in one is visible in the others. A line above the view names the selected day and counts its events, such as "Saturday 12 December" and "2 events". Each event shows who it is for, see [Who an event is for](#who-an-event-is-for).

Month shows a grid of days. A cell holds at most three rows of events, and a "+N more" button counts the events not shown and opens the Day view. A timed event shows its marks and start time on a row above the title, without its end, and an all-day event is one line without a time. Arrow keys move between days, Home and End jump to the start or end of the week row, and Enter selects the day. Selecting a day makes it the current date.

Week shows one column per day with a date button that selects the day. Each event shows its marks and its time above the title: the start, such as "10:00", the start and end, such as "10:00–11:00", "All day", or "Day 2 of 3". A long title wraps. A week with no events says "Nothing planned this week." above the columns, with an Add event button.

Day shows the events of one date as rows with the time, such as "10:00 to 11:00", the event, who it is for in words and "Last changed by" with the editor's first name beside the editor's badge, named from the event's last editor. Under the event, an occurrence of a repeating series says its rule in words, such as "Every week on Sat, 6 times". Month and Week show no editor badge. A day with no events says "Nothing planned for this day." and offers Add event.

In Week and Day, multi-day events come first, then all-day events, then timed events by start time. Month keeps that order, except that a multi-day event holds its row.

The first time events load, the page shows "Loading events…" in place of the view. From then on the view stays on screen when you move to another period or view. Until the events arrive it shows no events and no count, and does not call the period empty. A thin bar along its top edge marks a load that takes more than a moment (about 300 ms), so a fast answer does not flash one. The bar takes no room, and it carries the text "Loading events…" for screen readers.

A period you have already seen shows its events straight away, with no bar, while they are read again in the background. A change another person made appears when that read answers. After a save or delete the page forgets the periods it is not showing, so they load like new ones. When the server answers with an error the page shows an alert with the reason and a Retry button; events already on screen for that period stay.

## Repeating events

Each date of a repeating series shows like a single event: a chip on its date, with a repeat mark (two arrows in a loop) at the end of the chip's line, or of its top row when the chip is stacked. Its accessible name ends with ", repeats", such as "Choir, 18:00 to 19:00, Everyone, repeats". Selecting a date opens that occurrence, not the series. The Day view also writes the rule under the chip, and a rule on the second, third or last weekday of a month says so, such as "Every month on the last Saturday".

In the Day view each date of a series names its own last editor. If bob changes only one date that alice added, that date says "Last changed by bob" and the others "Last changed by alice". An event whose last editor is unknown says nothing.

A series of several all-day days repeats as bars: each occurrence is one bar over its own days, as a single multi-day event is, see below.

## Events over several days

An all-day event with an end date shows on every day from its start to its end. It keeps one row across the days of a week, so a day can have an empty row where another day's event runs. In Month the days are joined into one bar with the title written once in each week, and pressing any part of the bar opens the event. Week joins the days too and repeats the title on each. The Day view, the phone's day list and a screen reader say which day it is, such as "All day, day 2 of 3".

A timed event shows on its start day only. This includes an older one that ends on a later day, which shows its start time and no end.

## Who an event is for

An event is for Everyone or for some of the names an admin manages. Its chip is tinted with one of four colours when it is for one person, taken from the order in which names were added, with the accent colour for Everyone and grey for several people.

The marks on the chip repeat this without colour. Everyone has a group icon, and other events have one circle per name, up to three, then "+N" for the rest. A circle holds the first letter of the name. When another name starts with the same letter it holds as many letters as it takes to tell them apart, so "Jane" and "John" show "Ja" and "Jo". Pointing at the marks shows the full names.

Where there is room the names are written out: in the Day view's own column and in the phone's day list. They are first names, or full names where two people share a first name. A screen reader hears each event as its title, its time and the names. The time is "All day", the start, or the start and end as "10:00 to 11:00", with "day n of m" for an event over several days. A name added while the page was open reads "Someone" until the page has asked for the names again, which it does by itself.

The event form sets who an event is for, see [Choose who it is for](#choose-who-it-is-for).

## Show only some people

A "Showing" choice above the selected day offers Everyone, Just me and a toggle for each enabled name, and works like "Who is it for". On a phone a "Showing: <names>" button beside the Month or Week choice opens a sheet, "Whose calendar", with the same choice and a "Done" button.

A filtered view shows the events for Everyone and the events that name at least one chosen person. The counts, the "Nothing planned" messages and the phone's dots follow what is shown. Changing the choice reads nothing from the server.

The choice is remembered on the device. A remembered name that has since been disabled or removed is dropped, and when none or all of the enabled names are left the calendar shows Everyone. When the browser blocks its storage, the choice lasts until the page is closed.

## When the server cannot be reached

The header then says "Refresh failed" and a banner under it says "Can't reach the server. What you see may be out of date." with a Retry button. The events loaded earlier stay on screen. Add, Save and Delete stay usable, and a write that cannot reach the server fails with its usual failure message and keeps what was typed. The banner goes away, and the events and the change list are read again, when Retry succeeds or the browser reports that the network is back.

## Add or edit an event

An Add event button opens a form for the chosen day, starting at 12:00 with no end, for Everyone. Selecting an existing event opens the same form with its values. The form says "Saving as" with the device's name, and the edit form adds "Last changed by" with the editor's first name when the event says who changed it last. It has a Title, an "All day" switch, the date and time fields and the "Who is it for" choice, in that order. With All day off the fields are "Date", "Starts" and "Ends (optional)". With All day on they are "Start date" and "End date (optional)", and there is no time field.

The end is what the fields say. Changing the date or the start leaves "Ends" and "End date" as they are. A "Clear" button beside an optional field empties it and moves the cursor there. The button is hidden while the field is empty and keeps its place, so nothing moves.

"Ends" opens empty for an older timed event whose end is on a later day or not after its start, and saving the event then removes that end. "End date" is filled only for an event that ends on a later day than it starts. An event saved with its time zone keeps its stored start, end and zone when no date or time field was changed, so a rename from another zone moves nothing.

The form checks the input before it sends anything, and shows each message under the date and time fields, linked to its field. Typing clears the messages.

| Message | When |
| --- | --- |
| "Give the event a title." | The title is empty |
| "Pick a date." | The date is empty |
| "Pick a start time." | A timed event has no start time |
| "The end date is before the start date." | An all-day event ends before it starts |
| "The end time must be after the start time." | "Ends" is the same as or before "Starts" |

"Save event" shows "Saving…" while the request runs. After a save the form closes and the views reload. Cancel and Escape close the form without saving.

## Choose who it is for

"Who is it for" offers Everyone, Just me (the device's own name) and a toggle for each enabled name, with the name in words beside its mark. A new event is for Everyone, and every enabled name then shows as selected. Pressing a name from Everyone keeps all the others selected and drops that one. Choosing all of the names, or none, means Everyone.

A disabled name is not offered. The form of an event that already names it still shows it, so it can be kept or removed. When a save is refused because the list of names changed meanwhile, the form stays open, says "The list of names changed. Check who this is for and save again." and reads the names again, which drops a name that was disabled.

## Delete an event

The edit form has a "Delete event" button ("Delete" on a phone). It opens "Delete this event?", which names the event and the person the change is recorded under. Cancel has the focus, and Cancel, Escape or a press outside closes the question without deleting. While the request runs the dialog shows "Deleting…". After success the dialog closes and the views reload.

## When something goes wrong

Every message keeps the form or dialog open, so nothing typed is lost.

- Someone else changed the event first: the form keeps your input and a banner says who changed it and when, with a "Reload their version" button. That shows the saved copy and keeps your text underneath for copying. Dates and times are written in words, with any end, such as "Saturday 12 December" and "09:00 to 10:00", and who it was for is written as "For:" and the names. A delete says the event changed and offers Reload.
- Too many requests: the message says to try again shortly.
- Any other failure: the form says `Couldn't save "<title>". Check your connection and try again.` and the delete dialog says the same with "delete".

## Who is shown as the editor

Every change is saved under the name the device is registered to. The page sends no name with a save, and offers no way to choose one. See the [change log overview](../change-log/overview.md).

## Checked and unchecked

Checked by the tests in `web/src/views/` and `web/src/editing/`, which run under jsdom (a simulated browser) against an in-memory fake of the API. Checked once in headless Chrome, with the built stylesheet and mock data in the light theme: the bars and rows of the month at 1280 and 768 px, of the week at 1280 px and of the phone month at 390 px, and "Last changed by" on the day row at 768 px. Unchecked: the repeat mark and the rule line in any real browser, because they were checked only under jsdom. Unchecked: the look of the form's date and time fields and their "Clear" buttons in any real browser. Unchecked: the screens against the real server in a real browser, and the keyboard behaviour in real browsers. Unchecked: the layouts in a real phone or tablet browser, see the [responsive layout overview](../responsive-layout/overview.md).
