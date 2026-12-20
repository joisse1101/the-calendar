# Calendar views

The web app shows events in a month, a week and a day view, and lets every registered device add, edit and delete an event, see [device access](../device-access/overview.md). This page says what a visitor sees and does in each screen. The code sits in `web/src/views/` and `web/src/editing/`.

| I want to | Do this |
| --- | --- |
| See a whole month | Choose Month in the view selector, see [The three views](#the-three-views) |
| See one week or one day | Choose Week or Day, see [The three views](#the-three-views) |
| Follow an event over several days | Look for its bar, or "day n of m", see [Events over several days](#events-over-several-days) |
| Tell who an event is for | Look at its colour and marks, see [Who an event is for](#who-an-event-is-for) |
| Say who an event is for | Use "Who is it for" in the form, see [Choose who it is for](#choose-who-it-is-for) |
| Make an event repeat | Use "Repeats" in the form, see [Repeat fields](#repeat-fields) |
| Change or delete one date of a series, or more | Use the choice at the top of the form, see [Change part of a series](#change-part-of-a-series) |
| See only some people's events | Use "Showing", see [Show only some people](#show-only-some-people) |
| Look at the camera's footage for a day | Choose Camera in the Events \| Camera switch, see [Camera](#camera) |
| Find the days that have footage | Look for the camera mark in Month or Week, see [Camera marks](#camera-marks) |
| Move to another period | Use Previous, Next or Today, see [Header](#header) |
| Add an event | Press Add event, see [Add or edit an event](#add-or-edit-an-event) |
| Change an event | Select the event, edit the form and press "Save event", see [Add or edit an event](#add-or-edit-an-event) |
| Delete an event | Open the event, press Delete and confirm, see [Delete an event](#delete-an-event) |
| Understand a failure message | See [When something goes wrong](#when-something-goes-wrong) |
| Understand how it is built | Read the [design](design.md) |

## Header

The header at the top holds the name The Calendar, the Previous and Next arrows, the name of the period shown (such as "December 2026", "7 to 13 Dec 2026" or "12 December 2026"), Today, the view selector (Month, Week, Day), the profile control ("This device" with the device's name, which opens [Settings](../settings/overview.md)) and the Add event button. On a phone the header has no profile control and no strip, and Settings is the third tab. A Recent changes panel sits beside the views on a desktop and under them on a tablet. On a phone the header leaves out the view selector and Add event, because the phone has its own Month or Week choice and add button below the header, see [Responsive layout](../responsive-layout/overview.md#on-a-phone). Previous and Next move by one month, one week or one day, depending on the view. Today jumps back to the current date.

## The three views

All three views show the same events for the period on screen, so a change made in one is visible in the others. A line above the view names the selected day and counts its events, such as "Saturday 12 December" and "2 events". Each event shows who it is for, see [Who an event is for](#who-an-event-is-for).

Month shows a grid of days. A cell holds at most three rows of events, and a "+N more" button counts the events not shown and opens the Day view. A timed event shows its marks and start time on a row above the title, without its end, and an all-day event is one line without a time. Arrow keys move between days, Home and End jump to the start or end of the week row, and Enter selects the day. Selecting a day makes it the current date.

Week shows one column per day with a date button that selects the day. Each event shows its marks and its time above the title: the start, such as "10:00", the start and end, such as "10:00–11:00", "All day", or "Day 2 of 3". A long title wraps. A week with no events says "Nothing planned this week." above the columns, with an Add event button.

Day shows the events of one date as rows with the time, such as "10:00 to 11:00", the event, who it is for in words and "Last changed by" with the editor's first name beside the editor's badge, named from the event's last editor. Under the event, an occurrence of a repeating series says its rule in words, such as "Every week on Sat, 6 times". Month and Week show no editor badge. A day with no events says "Nothing planned for this day." and offers Add event.

In Week and Day, multi-day events come first, then all-day events, then timed events by start time. Month keeps that order, except that a multi-day event holds its row.

The first time events load, the page shows "Loading events…" in place of the view. From then on the view stays on screen when you move to another period or view. Until the events arrive it shows no events and no count, and does not call the period empty. A thin bar along its top edge marks a load that takes more than a moment (about 300 ms), so a fast answer does not flash one. The bar takes no room, and it carries the text "Loading events…" for screen readers.

A period you have already seen shows its events straight away, with no bar, while they are read again in the background. A change another person made appears when that read answers. After a save or delete the page forgets the periods it is not showing, so they load like new ones. When the server answers with an error the page shows an alert with the reason and a Retry button; events already on screen for that period stay.

## Camera

When the server has a camera feed set up, a person can look at the camera's footage for the selected day. The feed is a folder of videos and images that the server reads, see the [camera feed](../calendar-server/reference.md#camera-feed) in the server reference. When the server says no feed is configured, the page shows no switch and no camera mark, and the Day view shows events only.

### The Events | Camera switch

The switch has two choices, Events and Camera, and Events is chosen when the page opens. On a desktop and a tablet it sits in the Day view, beside the people filter. On a phone it sits under the selected day, in the day list. It keeps its place and size whichever side is chosen. On a desktop and a tablet the Add event button keeps its room but is hidden while Camera is chosen, so nothing in the header moves.

The choice belongs to the page and is not part of the address, so a reload goes back to Events. The date stays the same, so Previous, Next and Today move the camera day as they move the events. A phone's Previous and Next move by one day while the camera day is open.

### Camera marks

Month, Week and the phone's day grid draw a small camera mark on a day that has footage and on no other day. The date button's name ends with ", camera footage" for those days, and the line that counts the selected day's events ends with it too. A key line above Month and Week, and above the phone's day grid, explains the mark: "A day with this mark has camera footage." On a desktop and a tablet it adds "Pick the day, open the Day view and choose Camera.". The marks and the key line appear only while the feed is on.

### The camera day

The camera day shows a heading for the date with what the day holds, such as "6 videos, 7 images" or "No footage", then three parts.

The timeline runs from 00:00 to 24:00. Each video is a bar that starts at the video's time and runs for its length, with a minimum width, and each image is a dot. The time is the one in the file's name, as written. A video whose length could not be read gets the minimum width. On today only, a line marks the current time and the key says "Now" with the time. Pressing the strip picks the nearest item, and the earlier one when two are equally near. The bars and dots are also buttons, so the keyboard reaches them.

The viewer plays the picked video in the browser's own player, or shows the picked image. It also says the item's time and file name, the length of a video, and "Item n of m". When nothing is picked it says "Pick a time on the timeline", and a new day starts with nothing picked. A file that cannot be played says "Can't play this file" and offers "Download file".

Previous and Next, and the Left and Right arrow keys, step through all the items of the day in time order. At the first or last item the step stops, and the viewer says "That is the first item of the day" or "That is the last item of the day". They never move to another day, and with nothing picked both buttons are disabled. Space plays or pauses a picked video. The page leaves these keys alone where a control uses them itself, such as the video's own controls.

"Footage by hour" lists the items as thumbnails grouped by hour, with a filter of All, Videos and Images, each with its count. A filter with no items is disabled. The filter changes only the list: the timeline and the stepping still use every item of the day. Choosing a thumbnail picks that item. An image shows itself, and a video shows a play mark and its length.

Known difference: the design board says the filter also changes the stepping, while the page steps through all items. This is to be decided.

### Camera states

While the day is read, the timeline shows grey bars and the viewer and list show grey shapes under the status "Loading camera footage". The other states are these.

| State | What the page says |
| --- | --- |
| A day with no files | "No camera footage for 20 December." and "Footage shows up here when the feed folder has files for this day.", with an empty timeline |
| The feed folder cannot be read | "Can't read the feed folder. Check that it is available and try again." and a Retry button |
| The server cannot be reached | "Camera footage cannot be loaded while the server is unreachable." and the page's offline banner |
| Another failure | "Could not load camera footage:" and the reason, with a Retry button |

Retry reads the day again. The offline banner's Retry reads the camera day as well as the events, and so does the browser's report that the network is back. The day arrows keep working in every state.

### On a phone

Choosing Camera in the phone's day list opens the camera day as a screen of its own, with a back arrow named "Back to the calendar" at the left of its header and no tab bar. The arrow returns to the calendar and to Events. The header then shows the short date, and Previous and Next move by one day.

### Where the data comes from

The page reads a day's items from `/api/camera/items` and the days that have footage from `/api/camera/days`, and the browser loads each video and image from under `/footage`. The routes are in the [server reference](../calendar-server/reference.md#endpoints).

## Repeating events

Each date of a repeating series shows like a single event: a chip on its date, with a repeat mark (two arrows in a loop) at the end of the chip's line, or of its top row when the chip is stacked. Its accessible name ends with ", repeats", such as "Choir, 18:00 to 19:00, Everyone, repeats". Selecting a date opens that occurrence, not the series. The Day view also writes the rule under the chip, and a rule on the second, third or last weekday of a month says so, such as "Every month on the last Saturday".

In the Day view each date of a series names its own last editor. If bob changes only one date that alice added, that date says "Last changed by bob" and the others "Last changed by alice". An event whose last editor is unknown says nothing.

A series of several all-day days repeats as bars: each occurrence is one bar over its own days, as a single multi-day event is, see below.

## Events over several days

An all-day event with an end date shows on every day from its start to its end. It keeps one row across the days of a week, so a day can have an empty row where another day's event runs. In Month the days are joined into one bar with the title written once in each week, and pressing any part of the bar opens the event. Week joins the days too and repeats the title on each. The Day view, the phone's day list and a screen reader say which day it is, such as "All day, day 2 of 3".

A timed event shows on its start day only. This includes an older one that ends on a later day, which shows its start time and no end.

## Who an event is for

An event is for Everyone or for some of the names an admin manages. Its chip is tinted with the colour that person picked in Settings, one of twelve, or a neutral grey when they have picked none, with the accent colour for Everyone and grey for several people.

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

An Add event button opens a form for the chosen day, starting at 12:00 with no end, for Everyone. Selecting an existing event opens the same form with its values. The form says "Saving as" with the device's name, and the edit form adds "Last changed by" with the editor's first name when the event says who changed it last. It has a Title, an "All day" switch, the date and time fields, "Repeats" and the "Who is it for" choice, in that order. The form of a date in a repeating series starts with one more choice, see [Change part of a series](#change-part-of-a-series). With All day off the fields are "Date", "Starts" and "Ends (optional)". With All day on they are "Start date" and "End date (optional)", and there is no time field.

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
| "Say how often it repeats, 1 or more." | "Repeat every" is empty, below 1 or not a whole number |
| "Say how often it repeats, 999 at most." | "Repeat every" is above 999 |
| "Pick at least one day to repeat on." | A weekly custom rule has no weekday chosen |
| "Pick a repeat end date on or after the first day." | The end date is empty or before the first day, or the rule gives no date from the first day on, such as a Monday-only rule that starts on a Wednesday and ends the next day |
| "Say how many times it happens, 1 or more." | "After" has a count that is empty, below 1 or not a whole number |
| "Say how many times it happens, 999 at most." | "After" has a count above 999 |

The five messages about the repeat show under the repeat fields and are linked to the field they are about: the number, the weekday group, the end date or the count. A save that the server refuses because the rule gives no date shows the end date message too.

"Save event" shows "Saving…" while the request runs. After a save the form closes and the views reload. Cancel and Escape close the form without saving.

## Repeat fields

"Repeats" sits between the date and time fields and "Who is it for". It offers "Does not repeat", "Every day", "Every week", "Every month", "Every year" and "Custom…", and a line below it says the chosen rule in words, such as "Every week on Sat" for Saturday 12 December. The line keeps its height while it is empty, so choosing "Does not repeat" does not move the fields under it. It is announced politely when it changes. An event that is saved with a rule becomes a series, whether it is new or was a single event before.

"Custom…" opens a box with "Repeat every", a number and a unit (days, weeks, months or years). For weeks the box shows a toggle for each weekday, Mo to Su, and the weekday of the first day starts chosen. For months a "Repeats on" choice offers "Day 12" or the weekday of the month such as "The second Saturday", and for years the box says "Repeats on 12 December. Change the date above to move it." "Ends" has "Never", "On date" with a date field and "After" with a number of times. Typing in the date or the number chooses its own end. A repeating event's rule opens as a plain choice, such as "Every week", only when it is nothing more than that choice, and otherwise as "Custom…".

On a touch screen the weekday toggles and the end choices are at least 44 px, and the weekday row wraps to a second line when seven of them do not fit the width.

For a monthly rule by weekday, the words use the weekday number the series stored while the date is still the one the form opened on, and the date's own number once the date changes. So a series made on "the last Saturday" that falls on a date which is also the fourth Saturday still reads "last" until the date is changed.

A series keeps the time zone it was made in. When the form is opened from a browser in another zone, its dates and weekdays are the browser's, and the form moves a rule's weekdays and end date to the series' zone when it saves. A change of a London Saturday series from New York therefore still happens on Saturdays in London. See the [design](design.md#repeat-fields-in-the-form).

## Change part of a series

The form of one date in a repeating series starts, above the Title, with "This event repeats. Change or delete" and three choices: "This event", "This and following" and "All events". "This event" is chosen when the form opens. Then the date is that date's, the repeat fields are replaced by "Only this date changes. Pick another choice above to change how it repeats.", and a save changes that date alone. With "This and following" or "All events" the repeat fields show the series' rule, and a save changes the series from that date on or the whole series. A series changed for all events keeps its first date unless the date is moved, and a date removed earlier stays removed unless the date is moved.

## Choose who it is for

"Who is it for" offers Everyone, Just me (the device's own name) and a toggle for each enabled name, with the name in words beside its mark. A new event is for Everyone, and every enabled name then shows as selected. Pressing a name from Everyone keeps all the others selected and drops that one. Choosing all of the names, or none, means Everyone.

A disabled name is not offered. The form of an event that already names it still shows it, so it can be kept or removed. When a save is refused because the list of names changed meanwhile, the form stays open, says "The list of names changed. Check who this is for and save again." and reads the names again, which drops a name that was disabled.

## Delete an event

The edit form has a "Delete event" button ("Delete" on a phone). It opens "Delete this event?", which names the event and the person the change is recorded under. For a date of a repeating series the question also says what goes, using the choice made at the top of the form, and asks nothing more about it: "Only the one on 12 Dec.", "The one on 12 Dec and every one after it." or "Every event in the series." So the question for one date reads `This removes "Pottery class" for everyone. Only the one on 12 Dec. The change is recorded under alice.` If the series changed meanwhile, the dialog says so and nothing is removed. Cancel has the focus, and Cancel, Escape or a press outside closes the question without deleting. While the request runs the dialog shows "Deleting…". After success the dialog closes and the views reload.

## When something goes wrong

Every message keeps the form or dialog open, so nothing typed is lost.

- Someone else changed the event first: the form keeps your input and a banner says who changed it and when, with a "Reload their version" button. That shows the saved copy and keeps your text underneath for copying. Dates and times are written in words, with any end, such as "Saturday 12 December" and "09:00 to 10:00", and who it was for is written as "For:" and the names. A delete says the event changed and offers Reload. For a date of a series the reload fetches that date, and the form opens on "This event". If that date was removed meanwhile, the form says the event was deleted and keeps the text. When the text typed before differs in its repeat from the saved one, the earlier text lists it as "Repeats:" with the rule in words.
- Too many requests: the message says to try again shortly.
- Any other failure: the form says `Couldn't save "<title>". Check your connection and try again.` and the delete dialog says the same with "delete".

## Who is shown as the editor

Every change is saved under the name the device is registered to. The page sends no name with a save, and offers no way to choose one. See the [change log overview](../change-log/overview.md).

## Checked and unchecked

Checked by the tests in `web/src/views/` and `web/src/editing/`, which run under jsdom (a simulated browser) against an in-memory fake of the API. Checked once in headless Chrome, with the built stylesheet and mock data in the light theme: the bars and rows of the month at 1280 and 768 px, of the week at 1280 px and of the phone month at 390 px, and "Last changed by" on the day row at 768 px. Unchecked: the repeat mark and the rule line in any real browser, because they were checked only under jsdom. Unchecked: the look of the form's date and time fields and their "Clear" buttons in any real browser. Unchecked: the repeat fields, the custom box and the choice of what to change in any real browser, at any width, and whether nothing moves while typing in them, because they were checked only under jsdom. Unchecked: the wrapping of the weekday toggles at 320 px. Unchecked: the screens against the real server in a real browser, and the keyboard behaviour in real browsers. Unchecked: the layouts in a real phone or tablet browser, see the [responsive layout overview](../responsive-layout/overview.md).

The camera parts were read from the code in `web/src/views/` and `web/src/hooks/`, and the code was written with tests under jsdom. Unchecked: nothing in the camera day was compared in a browser against the design files at 1440, 768 and 390 px, because the design review comes in a later task of this change. Unchecked: the real camera and a real Raspberry Pi. Unchecked: playing a real video in a real browser, so the player, the length of a bar and the "Can't play this file" message are untried there.
