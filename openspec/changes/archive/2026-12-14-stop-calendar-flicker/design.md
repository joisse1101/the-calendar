# Design

## Context

See proposal.md - Why. `useEvents` sets its state in an effect. On a range change it resets to "never loaded", and `CalendarPage` draws the views only when the range has loaded or the page is offline. The hook already remembers one read, the last one, so that an offline move away and back still shows it. The views can already be drawn without data (`isUnread`), which the offline state uses.

## Goals / Non-Goals

**Goals:**

- One cause, one place: the hook says what may be shown for the range asked for, and the page only draws it.

**Non-Goals:**

- Serving a week or day from a month already read. Each range is its own entry.
- Keeping the cache across a page reload.
- Changing the change log or the editor badges, which already keep their data across moves.

## Decisions

### The cache is a map inside `useEvents`

The one remembered read becomes a `Map` from range (`from|to`) to events, held for the life of the hook. The page stays mounted on the phone's Changes tab, so the map does too. A data-fetching library was passed over: this needs a few lines and one caller. The map has no size limit, because a visit reads few ranges.

### The hook never returns another range's events

The state records which range it belongs to. When that differs from the range asked for, the hook returns, during the same render, the cached events for the new range, or none. Resetting in the effect alone leaves one render with the new dates and the old events, which matters now that the view stays mounted.

The "none" value is one constant array. `CalendarPage` reports the shown ids from an effect that depends on `events`, so a new empty array on each render would loop.

### Two ways to read again

`reload` keeps the cache and serves Retry and the return of the network. A new `invalidate` empties the cache and then reloads, and serves saves and deletes, including a write that found the event changed or gone. Emptying on `reload` was passed over because an offline Retry would throw away the only data left. The events on screen live in the state, not only in the map, so `invalidate` does not blank them. A read started before a write cannot refill the map, because the effect cleanup already discards it.

The whole map is emptied, not one entry, because an edit can move an event between ranges.

### The view stays once anything has loaded

The hook also returns `hasEverLoaded`, set on the first successful read and never cleared. The page draws the views when `hasEverLoaded` or offline, and keeps passing `isUnread` for a range with nothing to show. The first load keeps today's status line. The phone legend follows the same flag, so it no longer changes place.

### The indicator is laid over the top edge

For a load after the first, the status is a bar positioned on the top edge of the calendar area, so it takes no space. Its text is visually hidden and in a `status` role. A CSS animation delay keeps the bar invisible for about 300 ms, so a fast answer on a home network does not turn the indicator into a new flicker. A line in the flow was passed over because it pushes the view down, and a header label because the phone header can wrap. A background read of a cached range shows no indicator, as reload after a save does today.

## Risks / Trade-offs

- [A cached range can be out of date for a moment] → it is read again every time it is chosen.
- [A first visit still fills in: events, counts and empty messages appear after the grid] → accepted. The empty week or day message can push content down once.
- [Month rows may grow when events arrive] → not measured; check in a browser during apply.
- [Grid keyboard focus now survives a period change, because the grid is no longer remounted] → covered by a test that moves to another month and checks that one day is in the tab order.
