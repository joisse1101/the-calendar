## Context

`Sheet` (phone) focuses the first focusable element in its body when it mounts (`Sheet.tsx:26`), which is the Title input. `EventForm` (tablet and desktop) does the same in the native dialog (`EventForm.tsx:269`). `Sheet` is also used by the people filter and the admin dialogs, which must keep their behaviour.

## Goals / Non-Goals

**Goals:** an existing event opens without a keyboard; a new event is unchanged; focus stays trapped and Escape still closes.

**Non-Goals:** changing focus in other sheets or dialogs; scrolling or resizing for the keyboard when the user taps a field.

## Decisions

- **`Sheet` prop `initialFocus?: "first" | "panel"`, default `"first"`.** With `"panel"` the panel (`tabIndex={-1}`, already `role="dialog"` with a name) takes focus. The Tab handler already wraps focus when it is outside the first and last items, so the trap works. Alternative: focus the Close or Cancel button. Rejected: a screen reader would announce a button before the dialog name.
- **`EventForm` passes `initialFocus="panel"` when `mode === "edit"`.** In the dialog branch, edit mode skips the `querySelector("input")?.focus()` call and focuses the dialog element (`tabIndex={-1}`). `showModal()` with no autofocus target would also focus the first control, so the explicit call to the dialog is needed.
- **Mode decides, not width.** The same rule on all widths keeps one behaviour to test and also covers Android tablets.

## Risks / Trade-offs

- A keyboard user opening an event must Tab once to reach the first field. Accepted: reading comes first.
- Focus return to the opener is unchanged.
- jsdom cannot show the keyboard, so the real effect needs a manual check on an Android phone.
