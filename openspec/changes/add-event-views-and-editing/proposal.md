# Proposal

## Why

Change A gives the calendar a server and a store, and change B gives it the look and its base components. Nobody can yet see or change an event in a browser. This change adds the screens that make the calendar usable on a desktop: three ways to look at events, and a way to create, edit and delete them.

## What Changes

- Add month, week and day views at desktop width (1440 px), reading events from the API.
- Add an event form for new and edit, using the fields of the event schema from change A, with validation.
- Add delete through the ConfirmDialog from change B, with a waiting state and a failed state.
- Add an empty-day state for a day with no events.
- Send the event version number on every edit and delete, and show a short message when the server answers 409 (the event changed meanwhile). The full clash screen belongs to change E.
- Send the editor name on every write, using a placeholder default until change D adds the picker.
- Add tests with Vitest and testing-library against an in-memory mock server.

Out of scope: tablet and phone layouts, offline state and the edit-clash screen (change E), the "Editing as" picker and Recent changes (change D), and any change to the API or the store (change A).

## Capabilities

### New Capabilities

- `calendar-views`: month, week and day views, date navigation, the empty-day state, and the accessibility structure of each view.
- `event-editing`: the form to create and edit an event, its validation, and the handling of a stale save.
- `event-deletion`: delete with confirmation, the waiting and failed states, and the handling of a stale delete.

### Modified Capabilities

None. Changes A, B and D are separate changes; their specs are not changed here.

## Impact

- Code: new React components, hooks and an API client under the frontend of change A, plus Vitest tests and a mock server.
- API: no change. The client uses the endpoints, the version field, 409 and 429 from change A.
- Dependencies: testing-library packages, installed into the project folder only. Depends on changes A and B.

Wiki pages:

- added `wiki/calendar-views/overview.md`
- added `wiki/calendar-views/design.md`
- modified `wiki/_Sidebar.md`
- modified `wiki/Home.md`
- modified `CLAUDE.md`
