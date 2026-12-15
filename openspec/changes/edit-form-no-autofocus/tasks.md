## 1. Sheet

- [x] 1.1 Add `initialFocus?: "first" | "panel"` (default `"first"`) to `Sheet`; with `"panel"` give the panel `tabIndex={-1}` and focus it on mount instead of the first control
- [x] 1.2 Add `Sheet.test.tsx` cases: `"panel"` focuses the panel, then Tab reaches the first control and Shift+Tab wraps; the default still focuses the first control

## 2. Event form

- [x] 2.1 Pass `initialFocus="panel"` to the phone `Sheet` when the form is in edit mode
- [x] 2.2 In the dialog branch, give the dialog `tabIndex={-1}` and focus it, not the first input, in edit mode; keep the Title focus for a new event
- [x] 2.3 Update `EventForm.test.tsx`: new event has the Title focused; an existing event has no input focused, at phone width and at desktop width, and Escape still closes

## 3. Docs and check

- [x] 3.1 Update `wiki/responsive-layout/design.md` (the Sheet paragraph) with the `initialFocus` prop and the rule for existing events; run `python scripts/check_docs.py`
- [x] 3.2 Run `npm test` and `npm run build`
- [x] 3.3 Check on an Android phone that opening an event shows no keyboard and that adding one does
