# Responsive layout design

## Current design

This section says how one page serves three widths and why. For what a visitor sees, see the [overview](overview.md).

### Breakpoints

The edges live in `web/src/styles/breakpoints.ts`. A phone is up to 599 px, a tablet is 600 to 1023 px and a desktop is 1024 px and wider. CSS media queries cannot read custom properties, so the numbers are constants there, and the style test checks that each width in a stylesheet's media condition is one of these edges. Assumed: the edges are ours, because the boards fix only 768 and 390 px. Keeping them in one place makes a correction one edit.

### One component tree

All widths render the same components from the same data, so there is one set of tests and one fetch. Separate phone components were passed over because they double the tests and drift apart. CSS media queries decide most differences. Two things need script, which are the choice between sheet and dialog and the week strip, so a small hook in `web/src/hooks/useViewport.ts` reads `matchMedia` and returns phone, tablet or desktop.

### Routes

The routes are `/` and `/changes`, and an unknown path falls back to `/`. The date and view stay in query parameters, so a reload keeps them. The phone tab bar renders two links to these routes. Client-side tab state was passed over because routes give reload and the back button for free. Assumed: the Site map board, which is not supplied, matches.

### Visibility table

`web/src/styles/visibility.ts` holds the table of parts by width, and the test `web/src/views/visibility.test.tsx` renders 1280, 768 and 390 px with one data set and checks it. Assumed: the table matches the Who sees what board, which is not supplied.

| Part | Phone | Tablet | Desktop | Hidden by |
| --- | --- | --- | --- | --- |
| View selector in the toolbar | hidden | shown | shown | script |
| Month grid | hidden | shown | shown | script |
| Week strip and day list | shown | hidden | hidden | script |
| Tab bar | shown | hidden | hidden | script |
| Recent changes panel | hidden | shown | shown | CSS |
| Colour legend | shown | shown | shown | not hidden |
| Editor badge in month cells | hidden | hidden | shown | CSS |
| "Editing as" control | shown | shown | shown | not hidden |

On a phone the page reads the week range, as the week view does, so the strip and the week view share one request. The Recent changes panel stays in the markup and CSS hides it at 599 px and below, because the Changes tab already shows the log. The two column grid of the page becomes one column at the same width.

### Month cells

A month cell is about 75 px wide on a tablet, so `web/src/views/MonthView.css` stacks the time, title and category of an event and cuts each line short instead of wrapping it. The grid columns are `minmax(0, 1fr)`, which stops a long title from widening its column.

### Theme and native controls

Each theme in `web/src/styles/tokens.css` sets `color-scheme`, so the browser draws date icons and checkboxes to match it.

### Sheet

One `Sheet` component in `web/src/components/Sheet.tsx` wraps the "Editing as" picker and the event form at phone width. It traps focus, closes on Escape and returns focus to the control that opened it. Wider widths keep the popover and the dialog. A sheet library was passed over to avoid a new dependency.

### Touch targets and no sideways scroll

The token `--target-min` is 44 px. Each interactive class sets it as a minimum height and width inside `@media (pointer: coarse)`, and `web/src/components/touch-targets.test.ts` lists the classes and fails when one is missing. The page sets a maximum width of 100% and hides horizontal overflow, grid columns use `minmax(0, ...)` and long words wrap, so nothing widens the page down to 320 px. The token `--tab-bar-height` is the height of the fixed tab bar, and at phone width the page adds that much padding at the foot so the bar covers nothing.

### Contrast

`web/src/styles/contrast.test.ts` computes the contrast ratio of colour token pairs in both themes. Text pairs need 4.5 to 1, and large text, icons, control borders and the focus ring need 3 to 1. It covers the pairs the tab bar, the sheet and the strip use. A test feeds the checker a low contrast sample pair and expects a failure, which shows the check can fail.

### Connection state

`web/src/hooks/useConnection.tsx` holds one flag, offline, in a provider that `CalendarApp` mounts and that `CalendarPage` mounts for itself when used alone. Reads decide the flag: the page reports a read that did not reach the server as offline and any read that got an answer from it as online. A read did not reach the server when it got no answer, or got a 502, 503 or 504 without the API's error body, which is what the Vite dev proxy or another gateway sends when the server is down. Reads decide it because the browser's own online flag can say online while the server is down. The browser's offline event also sets the flag, and its online event makes the page read again, so the read result clears the flag. `useEvents` remembers the last successful read. A later failed read of that range keeps its events, also after a move to another range and back, so the offline banner can sit over the last good data. A range that was never read shows no events.

While the flag is set, `writesDisabled` is true. The toolbar "New event", the add buttons in the day, week and phone views, the empty state button, the form's Save and Delete, and the delete confirmation read it and disable themselves. One message, "Changes cannot be saved until the connection returns.", gives the reason in the page banner, in the form and in the delete dialog. Outside a provider the connection counts as online, so a form or dialog used alone behaves as before.

### Empty state

The page shows "No events yet" and an add button when a read of the range succeeded with no events and the page is not offline. The views stay in place under it.

### Edit clash

A save that gets 409 keeps the form's values and shows the clash banner with "Reload their version". The button fetches the event with `getEvent` in `web/src/api/client.ts`, sets it as the form's base so the next save sends its version, and fills the form with it. The earlier values are kept in state as read-only lines until the form closes, and a second clash repeats the steps and replaces them with the newest draft. A 404 on save or on reload means the event was deleted, so the banner says so, offers no reload and Save is disabled. The form then calls `onGone` so the page reads again and drops the event. There is no merge: the person copies what they need. The real server answers 409 for a stale version and 404 for a missing event, and the mock server in `web/src/api/mockServer.ts` does the same. On a phone the form is already a `Sheet`, so the banner shows inside it with no extra code.

### Limits

jsdom does not lay out the page, so CSS rules are tested through class and token checks and the mocked width tests cover behaviour. Unchecked: nobody has run the page in a real phone browser.
