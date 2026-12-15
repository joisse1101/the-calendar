## Why

A family calendar needs trips and visits that last several days, and events that only have a start. Today every timed event is given an end one hour later, and the form has no way to say when something ends. This is change 2 of 3 for GitHub issue 10; repeating events follow.

## What Changes

- **BREAKING**: an event's `end` may be `null`, and reading an event also gives `timeZone` (`null` for events from before this change). Creating and editing an event sends both `end` and an IANA `timeZone`.
- **BREAKING**: a timed event's end, when set, is later than its start and on the same day in that time zone.
- The upgrade keeps every event. A timed event that lasts exactly one hour loses its end, because the app derived it.
- An all-day event takes an optional end date and can span several days. A timed event takes an optional end time. Each has a "Clear" link that keeps its space when the field is empty.
- A multi-day event is drawn as one bar across its days in the month and week views, and says "day n of m" in the day view, the phone list and its accessible name. On the phone grid it is a titled bar.
- A timed event shows on its start day only. Editing a start no longer moves the end along.
- In the day view at tablet width, "Last changed by" stays on the event's row. `Tablet.dc.html` as rendered wraps it to a second line; that is a recorded departure.

Out of scope: repeating events, and the design's single form error message (messages stay linked to their field).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `event-api`: optional end, time zone, the rule for a timed end, and which events a range holds.
- `event-storage`: the record, the valid range and what the upgrade changes.
- `event-editing`: the end fields, their validation and their Clear links.
- `calendar-views`: multi-day bars, "day n of m", end times.
- `responsive-layout`: titled bars on the phone grid.

## Impact

- `shared/src/index.ts`: event and input schemas.
- `server/src/db.ts` (one new schema step that rebuilds `events`), `events.ts`.
- `web/src/`: event form and validation, grouping by day, a new lane module, month, week, day and phone views, mock server.
- `scripts/smoke_pi.sh` posts an event and must send `end` and `timeZone`.
- A page left open from before the update must be reloaded. Going back to an earlier release needs a restore of the database.

Wiki pages:

- modified wiki/calendar-server/overview.md
- modified wiki/calendar-server/reference.md
- modified wiki/calendar-server/design.md
- modified wiki/calendar-views/overview.md
- modified wiki/calendar-views/design.md
- modified wiki/ui-design/overview.md
- modified wiki/ui-design/design.md
- modified wiki/responsive-layout/overview.md
- modified wiki/responsive-layout/design.md
- modified wiki/deployment/overview.md
- modified wiki/deployment/design.md
- modified wiki/deployment/fixing-a-stopped-upgrade.md
