## Why

This is a family calendar, and people need to see at a glance who each event is for and show only the people they care about. Categories do not help with that. This is change 1 of 3 for GitHub issue 10; end dates and times, and repeating events, follow in later changes.

## What Changes

- **BREAKING**: categories are removed from the database, the API, the form and the views. The upgrade drops the stored category of every event.
- **BREAKING**: an event has `people`, a list of name ids, where an empty list means Everyone. Creating and editing an event sends it. Existing events become Everyone.
- **BREAKING**: the registered device session sends `nameId` and each name as `{ id, name, isDisabled }` instead of name strings.
- The event form gets a "Who is it for" picker: Everyone, Just me, or any names.
- Events show who they are for with colour and marks in the month, week and day views and on the phone, with names in words in the day view and the phone list. The legend is removed.
- The view can be filtered by people: a filter bar on tablet and desktop, a "Showing" sheet on the phone. Events for Everyone always show. The choice is remembered on the device.
- As the design files draw it, month, week and phone list no longer carry the last editor's badge. The day view keeps "Last changed by", and the edit form gains it.
- On the phone the dark mode switch moves into the name strip, to make room for the filter button.

Out of scope: optional end times, multi-day all-day events and their bars, repeating events, and the design's single form error message.

## Capabilities

### New Capabilities

- `event-people`: who an event is for, how names are chosen, marked, coloured and told apart, and how the view is filtered by them.

### Modified Capabilities

- `event-api`: events are created and edited with `people` and without a category.
- `event-storage`: the event record holds people and no category; the upgrade drops categories.
- `event-editing`: the form has a people picker instead of a category choice.
- `calendar-views`: views show who events are for; editor badges leave the month and week views.
- `responsive-layout`: phone dots per person, no legend, filter on the phone, dark switch in the name strip.
- `ui-components`: the event chip shows people; categories and the legend are removed.
- `device-access`: the registered state carries the name id and the names with their disabled flag.
- `theme-toggle`: the phone's switch is in the name strip.
- `recent-changes`: where the last editor shows.
- `design-tokens`: the category tokens are removed.

## Impact

- `shared/src/index.ts`: event, input and session schemas, and the rule that normalises a list of people.
- `server/src/db.ts` (two new schema steps), `events.ts`, `devices.ts`, `app.ts`.
- `web/src/`: session, event form, chips, month, week, day and phone views, filter state, mock server, tokens. `categories.ts` and the legend are deleted.
- `scripts/smoke_pi.sh` posts an event and must send `people`.
- A device that has the old page open must reload after the update. Going back to an earlier release needs a restore of the database.
- `CLAUDE.md` "Open design points".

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
- modified wiki/change-log/overview.md
- modified wiki/change-log/design.md
- modified wiki/device-access/design.md
- modified wiki/deployment/overview.md
- modified wiki/deployment/design.md
