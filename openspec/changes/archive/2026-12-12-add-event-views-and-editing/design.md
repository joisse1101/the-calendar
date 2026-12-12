# Design

## Context

See proposal.md for motivation. Change A provides the API (events with a version number, 409 on a stale write, 429 on rate limit) and the React and Vite app with Vitest. Change B provides the tokens and the Button, ViewSelector, EventChip, ConfirmDialog and shell components. This change builds the desktop screens on top of both. The exact field names come from the A schema, so the form reads them from the shared event type instead of redefining them.

## Goals / Non-Goals

**Goals:**
- One data path for all three views, so an edit shows in each view without extra code.
- Views that a screen reader and a keyboard can use.
- Tests that need no real server.

**Non-Goals:**
- Responsive layouts, the edit-clash screen and the editor picker (changes D and E). The code leaves a clear place for each: the view components take a layout-agnostic event list, and the 409 message sits behind one component that change E can replace.

## Decisions

### One events hook feeds every view

A single hook fetches the events for the visible date range and exposes the list, the loading state, the error and a reload function. Month, week and day only group and render that list. The alternative was one fetch per view, which duplicates loading and error handling.

### Grouping by day is a pure function

Events are grouped by local date in a plain function, which is tested alone. The month grid, the week lists and the day list all call it, so a day boundary bug has one place to live.

### ARIA grid for the month, real lists for week and day

The month uses role grid with rows and gridcells and arrow-key movement, because it is a two-dimensional table of days. Week and day use ul and li, because they are ordered lists and a list gives screen readers the item count for free. Phone-style grids in change E reuse the grid component.

### API client with a typed error

A small client wraps fetch and throws a typed error carrying the status. The form and the delete dialog map 409 to a stale message, 429 to a retry message and anything else to a generic failure. This keeps status handling out of components and lets tests drive each branch.

### Version number travels with the event

The edit form and the delete action read the version from the event they were opened with, and send it unchanged. After a success the hook reloads, so the next open has the new version. On 409 the minimal handling only shows a message and a reload action; the side-by-side clash screen is change E.

### Placeholder editor name

A constant holds the default editor name and a single function returns the current name. Change D replaces that function with the picker's value, so writes need no other edit.

### Tests use an in-memory mock server

Tests use a small in-memory fake of the API, wired in through the fetch layer, that stores events, checks versions and can be told to fail, stall or answer 409 or 429. The alternative of mocking fetch per test hides the version logic, which is the main thing to check.

## Risks / Trade-offs

- [Fake and real server drift apart] → The fake imports the shared event type and the version rule from change A, and one task checks the fake against the real routes if A offers a test helper.
- [Time zones move events to another day] → Group by local date and test events near midnight.
- [Rate limit hits during quick edits] → Show the 429 message and keep the form input, so nothing is lost.
- [Month grid keyboard handling is easy to get wrong] → Cover arrow keys, Home and End in tests.
