## Why

Tapping an existing event opens the event form, and the Title input takes focus at once. On Android that raises the keyboard over the event's details, but the person tapped the event to read it. Adding a new event is a typing task, so that case keeps its focus.

## What Changes

- Opening an existing event no longer focuses the Title input, on the phone sheet and on the tablet and desktop dialog. Focus goes to the sheet panel or the dialog itself, so Tab, Escape and the focus trap still work.
- Opening a new event still focuses the Title input.
- `Sheet` gets an optional `initialFocus` prop (`"first"` by default, or `"panel"`). Every other sheet keeps its current behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `event-editing`: adds a requirement for where focus lands when the form opens, for a new event and for an existing one.

## Impact

- Code: `web/src/components/Sheet.tsx`, `web/src/editing/EventForm.tsx`.
- Tests: `web/src/components/Sheet.test.tsx`, `web/src/editing/EventForm.test.tsx`.
- Not checked by tests: the Android keyboard itself, because jsdom has no keyboard. It needs a look on a real phone.

Wiki pages:
- modified wiki/responsive-layout/design.md
