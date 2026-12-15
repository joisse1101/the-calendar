## Context

See proposal.md - Why. The look comes from `.scratch/calendar-redesign-design/` (`app/calendar.js`, `app/app.css` and the three `.dc.html` files). This change builds on `event-people`, which is committed but not yet archived, so its deltas are the base for these.

Today `events.end` is `NOT NULL`, the form derives it (start plus one hour, or the old length), and `groupByDay` puts an event under every day it touches.

## Goals / Non-Goals

**Goals:** optional ends and end dates, a stored time zone for change 3, multi-day bars.

**Non-Goals:** repeats; using the time zone to display times (times stay in the browser's zone); the design's single error message.

## Decisions

### Stored form

One new schema step rebuilds `events`, because SQLite cannot change a column: create `events_new` with `end TEXT CHECK (end IS NULL OR end >= start)` and `time_zone TEXT` (nullable), copy every row with its id, drop `events`, rename, recreate the `events_start` index, and run `PRAGMA foreign_key_check`, throwing an error that names each table and rowid found, so the server does not start and nothing changes. It is a function step. The step reads the `sqlite_sequence` value of `events` before the drop and afterwards sets it to the larger of that and the copied ids, inserting the row if it is missing (every event deleted), or a deleted event's id would be reused and inherit its change-log rows. No table has a foreign key to `events`.

While copying, a timed event whose end is exactly one hour after its start gets `end = NULL` (compared as instants, not as text). Every other end stays, timed events spanning days included. `version` and `updated_at` do not change.

### Wire form and validation

`end` is a date-time or `null` and is required on both write bodies; `timeZone` is required there, a zone name that `Intl.DateTimeFormat` accepts and that is not a bare offset such as `+01:00`. The event answer has `timeZone: string | null`. The rule lives in `shared/`: an all-day end is the start or later; a timed end is later than the start and falls on the same calendar day as the start in `timeZone`. A range holds an event when `start <= to AND COALESCE(end, start) >= from`, on the server and in the mock server.

### Time zone sent by the page

The form sends the browser's zone. When an edit changes neither a date nor a time field and the event has a stored zone, the stored start, end and zone are sent back unchanged, so renaming an event from another zone moves nothing. With no stored zone, the form's values and the browser's zone are sent, so a timed end on a later day becomes `null` on any save. If the browser reports no usable zone, `UTC` is sent.

### All-day ends

No end date stores `end = null`. An end date stores 23:59 local of that day, as all-day events do today. The form shows an end date only when the end falls on a later day than the start (an end at local midnight belongs to the day before; `groupByDay` uses the same rule). Moving the start date past the end date is a validation error, not a silent move; the design's fields are independent.

### Old timed events that span days

They keep their stored end until saved, show on their start day only with the start time, and open in the form with an empty "Ends". A save stores what the form shows. "Ends" also opens empty when a stored timed end is not after its start.

### Form

Fields in order: Title, All day, then either "Start date" and "End date (optional)" side by side, or "Date" on a row of its own above "Starts" and "Ends (optional)", then "Who is it for". Each optional field has a "Clear" button on its label row, named "Clear end date" or "Clear end time", `visibility: hidden` while the field is empty, which empties the field and moves focus to it. Its hit area reaches the tap size without adding height. Messages: "The end date is before the start date.", "Pick a start time.", "The end time must be after the start time.", each linked to its field as today. The earlier text after "Reload their version" includes the end.

### Days, order and lanes

`groupByDay` returns, per day, items `{ event, day, days }` (day counts from 1). An all-day event covers its start day to its end day; a timed event covers its start day only. A day is ordered: multi-day first (by start), then all-day, then timed by start; ties by id. A pure module in `web/src/lib/` gives each multi-day event one lane per Monday to Sunday week (first free lane) and returns a day's rows in lane order, with a gap where another day of that week uses a lane. It is the design's `weekLanes` and `inLanes`.

### Words and chips

Time text: "All day", "10:00" or "10:00 to 11:00" (the end only when it is on the same local day), with ", day n of m" for a multi-day item. It is the day view's time column, part of every chip's accessible name, and the phone list's "<time text> · <names>". A month chip shows only the start time and no time for all-day. A week chip shows "10:00–11:00", "All day" or "Day n of m".

Month and week chips of a run join each other: square sides and no gap where it carries on within the week. In the month the first chip of the run in each week is drawn over the days it covers, with the title; the chips under it have no visible text and are not tab stops, but open the same event. The week view repeats the title each day. "+N more" counts hidden events, not gaps.

### Phone grid

As `Mobile.dc.html`: up to two bands per week under the day numbers, each with the tint of its people, their initials (the marks of `event-people`, or the group icon) and the title; bands are decoration (`aria-hidden`, clicks pass through) and the day button's name adds "<title>, day n of m". Events that are not banded stay dots. The same applies to the phone's week view.

## Risks / Trade-offs

- [A one-hour event someone meant loses its end] → it cannot be told apart from a derived one; the deployment page says so and the backup keeps it.
- [The same-day rule uses the editor's zone, and another viewer may see the end on the next day] → then that viewer sees the start only; acceptable for a family calendar.

- [With the `UTC` fallback the same-day check can refuse a valid local time] → only a browser that reports no zone is affected.

## Migration Plan

The step runs when the new server starts, in one transaction. Roll back by restoring the backup taken before the update.
