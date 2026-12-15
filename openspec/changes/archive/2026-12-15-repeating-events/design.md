## Context

See proposal.md - Why. The reference for the rule model, the scope logic and the look is `.scratch/calendar-redesign-design/` (`app/calendar.js`, `app/app.css`, the three `.dc.html` files). This change builds on `event-people` and `event-end-dates-and-times`, committed but not archived; their deltas are the base for these.

## Goals / Non-Goals

**Goals:** one set of repeat and scope code used by the server and the mock server; dates that are right across daylight saving and short months.

**Non-Goals:** RRULE or iCal; editing a removed date back; showing times in the event's zone (views stay in the browser's zone).

## Decisions

### Rule and stored form

`repeat = { freq, every, days, monthBy, nth?, ends, until?, count? }`, as in `app/calendar.js`; `days` are 0 (Monday) to 6, `until` is `yyyy-mm-dd` in the event's zone. `nth` (1 to 5, 5 = last) is new: it is stored for a monthly weekday rule so that splitting a "last Tuesday" series at a date that is also its fourth keeps "last". A normaliser keeps only the parts the frequency and `ends` use (`days` empty unless weekly, sorted and unique), and sets `nth` from the start date when it is missing or does not give the start date.

A series is one `events` row: `start`, `end` and `time_zone` are those of the anchor date, `repeat_rule` is the JSON. Removed dates are `event_exceptions(event_id, date)`. No foreign key to `events`, as for `event_people`. One new schema step adds `events.repeat_rule`, `events.updated_by` (references `names`, filled from each event's newest `change_log` row), `events.local_start` and `events.local_end`, `event_exceptions`, `change_log.scope` (CHECK one of the three) and `change_log.occurrence_date`.

`local_start` and `local_end` are the series' local start and end times, in ms after local midnight, set on every row with a rule (`local_end` null without an end) and null on one-offs. The anchor's instant cannot express them when the anchor date skips that time, as when a series is split on the day the clocks go forward. They come from the body's times in its zone, except that a body whose times equal the occurrence's copies the series'. They are not part of the API answer.

### Dates (`shared/src/repeat.ts`)

Pure, no dependency. Local dates are strings; zone conversion uses `Intl.DateTimeFormat` with `hourCycle: "h23"`. `toInstant(date, time, zone)` takes the offsets of the day before and after: of the instants whose local time is the asked one, the earliest (repeated hour); with none (skipped hour), the instant by the earlier offset, which lands one gap later.

An occurrence's start is its date at the series' local start time (`local_start`), and its end time is `local_end`; the anchor's instants give only the anchor date and its span. An all-day end is the anchor's end time on the date plus the anchor's span in days. A timed end is the anchor's end time on the same date; if that is not after the start (a clock change), it is the start plus the anchor's local length.

Occurrence dates are generated period by period as `seriesStarts` does, with two changes: a rule that does not end after N times jumps to the first period that can reach the range, and the loop stops at year 9999 (and at a step cap far above any real count) instead of after 1500 periods. `count` counts generated dates, removed ones included.

### Range

`GET /api/events` refuses more than 100 days (the page asks for at most 42). Series need their own query (`repeat_rule IS NOT NULL AND start <= to`), and one-offs and occurrences are sorted by start then id after expansion. Series rows with `start <= to` are expanded over the local dates from `from` minus the span minus one day to `to` plus one day, then filtered with the same overlap test as one-offs. The server and the mock server share `occurrencesInRange`.

### Wire form

Write bodies get required `repeat`; update and delete bodies get optional `scope` and `occurrenceDate`. The answer gets `repeat`, `occurrenceDate` and `updatedBy`. `GET /api/events/:id` without `occurrenceDate`, the create and update answers and the 409 `current` give the stored event, `occurrenceDate: null`; its start is the anchor, which need not be a date of the series. The `version` of an occurrence is the series'. The 409 body's `current` stays the stored event (the anchor). The web keys an item by `id@occurrenceDate`, else by id.

The server checks in this order: found, version, scope against whether the event repeats, occurrence date (generated and not removed), people, resulting rule gives a date.

### Scoped writes (`planUpdate`, `planDelete` in `shared/`)

Both return what the stored series becomes (or nothing) and, for an edit, a new record to add; the callers only write. `people` of every record is normalised against the series' stored people.

- `one`: add the date to the removed ones; the new record is a one-off with the body's fields.
- `following`: the old series ends the day before the earlier of `occurrenceDate` and the new start date (`ends: "date"`, no `count`); the new record starts at the body's start with the body's rule, its `count` reduced by the dates already past when the person left it unchanged. `moved` is the body's local start date minus `occurrenceDate`. Removed dates from that day on leave the old series; they go to the new one if `moved` is 0, else they are dropped. A new rule of `null` gives a one-off.
- `following` with no earlier generated date acts as `all`.
- `all`: `moved` = body's local start date (body's zone) minus `occurrenceDate`. If `moved` is 0 and `freq` and `monthBy` are unchanged, the anchor date stays. Else day and week series start at the first generated date plus `moved`; month and year series start in the first date's month (year) shifted by the months (years) between `occurrenceDate` and the new date, on the new date's day or nth weekday, stepping on by `every` until the day exists. `moved` not 0 also drops the removed dates. A `null` rule gives a one-off at the first generated date plus `moved`.
- In `following` and `all`, weekly days the body sends unchanged are rotated by `moved`.
- In `following` and `all`, a monthly weekday rule whose `nth` was 5 keeps 5 when `moved` is not 0 and the new date is the last such weekday of its month.
- In `following` and `all`, a body whose start and end equal the occurrence's keeps the series' local start and end times, so a DST-shifted occurrence (02:30 for 01:30) does not move the time of the old or the new series. The dates follow the rules above.
- A truncated or thinned series with no date left is deleted.

In `following` and `all`, `timeZone` must be the series' own (400 otherwise), so a series keeps its zone for its whole life and every date below is read in that one zone. `updated_by` and `updated_at` are set on every record whose fields or rule the person changed: the new record, and the series for `all`. Removing or truncating raises the series' version and leaves its last editor, so the other dates still name the right person.

### Change log

One row per action against the series id, with `scope` and `occurrence_date` (both null for a one-off). The title is the body's for an edit and the stored one for a delete. The new record of `one` or `following` gets no row of its own; `updated_by` covers it. The web no longer reads the log to name editors: `useLastEditors` is removed and names come from the session by `updatedBy`.

### Form

As `calendar.js` `EventFields`: the scope selector (the existing `ViewSelector`, with a visible label) first, "Repeats" after the date and time fields, the custom box, the summary line. A rule opens as a preset when `repeatOf` says so, else "Custom…". "The second Saturday" and the summary use the rule's `nth` while the date is unchanged, else the date's; `nth` is sent back only while the date is unchanged. `validateForm` also runs the shared "rule gives a date" check and shows its failure as the repeat end message. With "This event" the form sends `repeat: null`.

### Another time zone

The form shows the browser's dates and times; `days` and `until` are in the zone that is sent. So `shift` = the browser's date of an instant minus its date in that zone:

- On opening, weekly days and `until` move by `+shift` of the occurrence; on saving they move by `-shift` of the sent start. An unchanged rule therefore goes back as stored.
- An edit of a series sends the stored `timeZone`, never the browser's. A typed time is still the browser's instant. A typed all-day date is sent as 00:00 (end date 23:59) of that date minus `shift` in the stored zone.
- One-off events keep today's behaviour.

## Risks / Trade-offs

- [`following` or `all` overwrites or forgets separate events made with `one`] → they are independent events and stay as they are.
- [Moving a series every N weeks on several days across a week boundary changes which weeks pair up] → as in the design's model; rare.
- ["Reload their version" after someone split the series says it was deleted] → the text stays for copying.
- [From another zone, a timed series whose start and end cross midnight in the series' zone is refused with the end time message] → a rare case of the same-day rule.
- [A series first typed at a skipped local time keeps the shifted time] → the browser has already shifted it.

## Migration Plan

The step runs when the new server starts, in one transaction. Roll back by restoring the backup taken before the update.
