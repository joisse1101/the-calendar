# Proposal

## Why

The calendar flickers on every move to another period or view: the views are removed, a loading line takes their place, and they are drawn again when the events arrive. This also happens for a period the visitor saw a moment ago.

## What Changes

- After the first successful load, the calendar view stays on screen while another range of dates loads. It shows no events of the previous range and does not call the range empty before the answer arrives.
- The loading indicator for such a load takes no space, and its visible part appears only when the load is slow enough to notice.
- The page remembers the events of each range it has read. A range seen before is shown at once and read again in the background.
- A save or delete makes the page forget the remembered ranges.
- Not included: a data-fetching library, reading neighbouring ranges in advance, and any server or API change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `calendar-views`: the loading and error display changes, and showing a range seen before is added.

## Impact

- Web app only: `web/src/hooks/useEvents.ts`, `web/src/views/CalendarPage.tsx` and its stylesheet, `web/src/editing/CalendarApp.tsx`, and their tests.
- No change to the API, the database, the shared package or dependencies.

Wiki pages:

- modified wiki/calendar-views/overview.md
- modified wiki/calendar-views/design.md
- modified wiki/responsive-layout/design.md
