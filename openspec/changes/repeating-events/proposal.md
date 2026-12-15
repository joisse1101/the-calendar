## Why

A family calendar holds things that recur: a weekly class, the bins, a birthday. Today each date must be typed by hand. This is change 3 of 3 for GitHub issue 10.

## What Changes

- An event can repeat every day, week, month or year, or by a custom rule (every N, chosen weekdays, day of month or nth weekday), ending never, on a date or after N times.
- Changing or deleting a repeating event applies to this event (the default), this and following, or all events.
- Repeats keep their wall-clock time in the event's time zone across daylight saving.
- Month, week, day and phone views show each occurrence, mark it as repeating, and the day view says how it repeats.
- The change log says which part of a series was changed. "Last changed by" comes with the event itself.
- **BREAKING**: create and edit bodies require `repeat` (a rule or `null`); changing or deleting a repeating event requires `scope` and `occurrenceDate`; a range wider than 100 days is refused.

Out of scope: moving one occurrence within its series (it becomes a separate event), and repeat rules beyond the form's choices.

## Capabilities

### New Capabilities

- `event-repeats`: repeat rules, the dates they give, daylight saving, and what a scoped change or delete does.

### Modified Capabilities

- `event-api`: repeat fields, occurrences in a range, scoped writes, range limit.
- `event-storage`: the rule, skipped dates, last editor, log scope, upgrade.
- `event-editing`: the repeat fields and the scope choice.
- `event-deletion`: deleting one, following or all.
- `calendar-views`: repeat marks and the repeat line.
- `recent-changes`: the wording of a scoped change.

## Impact

- `shared/`: a new repeat module (dates, zones, scoped-write planning) and the schemas.
- `server/`: one new schema step, `events.ts`, `app.ts`.
- `web/`: event form, delete dialog, grouping and lanes, views, change list, mock server; `useLastEditors` goes.
- `scripts/smoke_pi.sh` posts an event and must send `repeat`.
- A page left open from before the update must be reloaded. Going back to an earlier release needs a restore of the database.

Wiki pages:

- modified wiki/calendar-server/overview.md
- modified wiki/calendar-server/reference.md
- modified wiki/calendar-server/design.md
- modified wiki/calendar-views/overview.md
- modified wiki/calendar-views/design.md
- modified wiki/change-log/overview.md
- modified wiki/change-log/design.md
- modified wiki/ui-design/overview.md
- modified wiki/ui-design/design.md
- modified wiki/responsive-layout/overview.md
- modified wiki/responsive-layout/design.md
- modified wiki/deployment/overview.md
