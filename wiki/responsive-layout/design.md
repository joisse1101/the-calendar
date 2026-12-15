# Responsive layout design

## Current design

This section says how one page serves three widths and why. For what a visitor sees, see the [overview](overview.md).

### Breakpoints

The edges live in `web/src/styles/breakpoints.ts`. A phone is up to 639 px, a tablet is 640 to 1023 px and a desktop is 1024 px and wider, as the design canvas says. CSS media queries cannot read custom properties, so the numbers are constants there, and the style test checks that each width in a stylesheet's media condition is one of these edges. Keeping them in one place makes a change one edit.

### One component tree

All widths render the same components from the same data, so there is one set of tests and one fetch. Separate phone pages were passed over because they double the tests and drift apart. CSS media queries decide most differences. Script decides what CSS cannot: the choice between sheet and dialog, the phone day grid in place of the desktop views, the profile control that only tablet and desktop draw, and the admin page's tabs in place of its two columns. A small hook in `web/src/hooks/useViewport.ts` reads `matchMedia` and returns phone, tablet or desktop.

### Routes

The routes are `/`, `/changes`, `/settings` and `/admin`, and an unknown path falls back to `/`. The date and view stay in query parameters, so a reload keeps them. The phone tab bar renders the Calendar and Changes links to these routes and a Settings tab that leads to `/settings`. Client-side tab state was passed over because routes give reload and the back button for free. On a wider screen `/changes` shows the calendar, because the panel already lists the changes, and `/settings` shows the calendar too, because Settings opens there as a dialog from the header. See the [Settings design](../settings/design.md#the-route-and-the-two-containers).

`CalendarApp` in `web/src/editing/CalendarApp.tsx` renders the admin page for an admin on `/admin`, so the calendar is not mounted there and reads nothing. A member's `/admin` address is replaced by `/`, so Back does not return to it. The server refuses a member's admin requests; the redirect only keeps the page from showing.

### Visibility table

`web/src/styles/visibility.ts` holds the table of parts by width, and the test `web/src/views/visibility.test.tsx` renders 1280, 768 and 390 px with one data set and checks it.

| Part | Phone | Tablet | Desktop | Hidden by |
| --- | --- | --- | --- | --- |
| View selector | shown | shown | shown | not hidden |
| Month grid | hidden | shown | shown | script |
| Day grid with bars and dots, and day list | shown | hidden | hidden | script |
| Tab bar | shown | hidden | hidden | script |
| People filter bar | hidden | shown | shown | script |
| People filter button | shown | hidden | hidden | script |
| People filter sheet, once opened | shown | hidden | hidden | script |
| Recent changes panel | hidden | shown | shown | CSS |
| Profile control | hidden | shown | shown | script |
| Settings entry | shown | shown | shown | not hidden |

Visitors at the same width see the same parts, except that only admins get the menu with the Admin choice, and the admin page. The Settings entry is the Settings tab on a phone and the profile control on a tablet and a desktop. The Recent changes panel stays in the markup and CSS hides it on a phone, because the Changes tab already shows the log. The two column grid of the page becomes one column on a tablet.

### Phone page

`web/src/views/PhoneCalendar.tsx` draws the day grid, the day list and the footer button. The view a phone shows is the chosen view, except that the day view shows as the month, so widening the screen brings the day view back. A phone therefore reads the same range a desktop reads in month and week view, and width changes no data. A week strip that always read one week was replaced for this reason.

A day's dots are counted in script, not clipped by CSS, so that "+N" can say how many are left out. The counting uses the design's fixed row width.

An event over several days is a band, drawn by `web/src/views/PhoneBand.tsx` from the lanes of `web/src/lib/lanes.ts`, and the first two lanes of a week are banded. The bands share the week's grid row with the day cells, so each cell and band names its column. A band is hidden from screen readers and lets taps through, so the day's button stays the only control and its name carries the event. A day under one or two bands moves its dots below them.

The day grid and the desktop month grid share `web/src/views/useGridFocus.ts`: one day is reachable by Tab, and the arrow, Home and End keys move from it. On a phone the focused element is the day's button inside its `gridcell`, which carries `aria-selected`.

`web/src/components/PageShell.tsx` has no strip and no dark mode control. It draws the profile control, which `CalendarApp` passes in, only on a tablet and a desktop, and a phone reaches Settings through its tab, see the [Settings design](../settings/design.md). `web/src/views/CalendarPage.tsx` draws one row with the view choice and the "Showing" button on the Calendar tab only. The footer and the tab bar are fixed and opaque, the page scrolls between them, and padding plus `scroll-padding-bottom` keep content and focused controls clear.

### Admin page

`web/src/admin/AdminPage.tsx` draws its own header, because the page shell's has a period to move through. It reuses the shell's header styles. Below 1024 px it shows one part at a time under a `ViewSelector`, and opens on Names. On a tablet and a desktop its header holds the profile control, which opens the Settings dialog directly. A phone has no profile control there, as its design draws none, and the phone tab bar is left out, so the page keeps no room for it and has no Settings entry. That gap is recorded in the [Settings design](../settings/design.md#the-admin-page-on-a-phone-has-no-way-to-settings).

### Month cells

The bar of an event over several days is the first chip of its run, sized in `web/src/views/MonthView.css` from the cell's content width, its padding and the line between cells. A month cell is about 75 px wide on a tablet, so a chip's title is cut short with "..." instead of wrapping, and at tablet width the marks overlap further to keep the marks and time on one row. The grid columns are `minmax(0, 1fr)`, which stops a long title from widening its column.

### Theme and native controls

Each theme in `web/src/styles/tokens.css` sets `color-scheme`, so the browser draws date icons and checkboxes to match it.

### Sheet

One `Sheet` component in `web/src/components/Sheet.tsx` wraps the event form, the people filter and the admin page's two forms at phone width. It traps focus, closes on Escape and returns focus to the control that opened it. Its header Close button can be left out where the content has its own way out, as a form's Cancel button. On open, focus goes to the first control by default; `initialFocus="panel"` puts it on the panel itself instead (the panel has `tabIndex={-1}` and no focus ring). The event form uses that for an existing event, and its dialog at wider widths does the same, so that no input opens a touch keyboard over the details the person came to read. A new event still focuses Title. Wider widths keep the dialog. The panel is at most 92% of the screen high, as in the design, so the header stays in view behind the scrim and a long form scrolls inside. A sheet library was passed over to avoid a new dependency.

### The repeat fields in the sheet and the dialog

`web/src/editing/RepeatFields.tsx` is one component for every width, drawn in the form's own column, so a sheet and a dialog differ only in their frame. The dialog's maximum height is the token `--form-max-height` and it scrolls inside, so a form with the custom box open is reachable on a short screen. The weekday toggles are a seven-column grid, and under the coarse pointer the grid becomes `auto-fit` columns of at least `--tap`, so they wrap instead of shrinking below the tap size or widening the sheet. The fixed widths of the number and date fields are the tokens `--field-short` and `--field-medium`. The summary line has a one-line `min-height` and the pressed state of a toggle changes colour and outline but not weight, so neither moves anything. Unchecked: the wrapping of the toggles at 320 px in a real browser, since jsdom does not lay the page out.

### Touch targets and no sideways scroll

The token `--tap` is 44 px. Each interactive class sets it as a minimum height and width inside `@media (pointer: coarse)`, and `web/src/components/touch-targets.test.ts` lists the classes and fails when one is missing, the form's weekday toggles and radio choices among them. The day grid runs to both edges of the screen, so its seven columns stay at least 44 px wide down to 320 px. The page sets a maximum width of 100% and hides horizontal overflow, grid columns use `minmax(0, ...)` and long words wrap, so nothing widens the page. The tokens `--tabbar-h` and `--footer-h` are the heights of the fixed bars, and at phone width the page adds that much room at the foot.

### Contrast

`web/src/styles/contrast.test.ts` computes the contrast ratio of colour token pairs in both themes. Text pairs need 4.5 to 1, and large text, icons, control borders and the focus ring need 3 to 1. It covers the pairs the tab bar, the sheet and the person colours use. A test feeds the checker a low contrast sample pair and expects a failure, which shows the check can fail.

### Connection state

`web/src/hooks/useConnection.tsx` holds one flag, offline, in a provider that `CalendarApp` mounts and that `CalendarPage` mounts for itself when used alone. Reads decide the flag: the page reports a read that did not reach the server as offline and any read that got an answer from it as online. A read did not reach the server when it got no answer, or got a 502, 503 or 504 without the API's error body, which is what the Vite dev proxy or another gateway sends when the server is down. Reads decide it because the browser's own online flag can say online while the server is down. The browser's offline event also sets the flag, and its online event makes the page read again, so the read result clears the flag. `useEvents` remembers the last successful read. A later failed read of that range keeps its events, also after a move to another range and back, so the offline banner can sit over the last good data. A range that was never read shows no events.

The flag only drives what the page says: the "Refresh failed" note and the banner. Writes stay usable, so a write that cannot reach the server fails with its own message and keeps what was typed. Outside a provider the connection counts as online.

### Empty state

The day list and the day view say "Nothing planned for this day." and the week view says "Nothing planned this week.". They show only after a successful read, and there is no page-wide empty block.

### Edit clash

A save that gets 409 keeps the form's values and shows the clash banner with "Reload their version". The button fetches the event with `getEvent` in `web/src/api/client.ts`, sets it as the form's base so the next save sends its version, and fills the form with it. The earlier values are kept in state as read-only lines until the form closes, and a second clash repeats the steps and replaces them with the newest draft. A 404 on save or on reload means the event was deleted, so the banner says so, offers no reload and Save is disabled. After a save that gets 409 or 404, or a reload that gets 404, the form calls `onOutdated` so the page forgets the ranges it has read and reads again behind the open form, which drops a deleted event. There is no merge: the person copies what they need. The real server answers 409 for a stale version and 404 for a missing event, and the mock server in `web/src/api/mockServer.ts` does the same. On a phone the form is already a `Sheet`, so the banner shows inside it with no extra code.

### Limits

jsdom does not lay out the page, so CSS rules are tested through class and token checks and the mocked width tests cover behaviour. Unchecked: nobody has run the page on a real phone.
