# Tasks

## 1. Viewport base and routes

- [x] 1.1 Add the breakpoint and 44 px tap-target tokens in one place, built on change B's tokens. Verify: a Vitest test reads them and checks phone, tablet and desktop edges.
- [x] 1.2 Add a `useViewport` hook over `matchMedia`, with a test helper that mocks widths 1280, 768 and 390. Verify: a hook test switches the mocked width and sees the value change.
- [x] 1.3 Add the routes `/` and `/changes` with fallback to `/`, keeping date and view in query parameters. Verify: testing-library tests render each route, reload a `/changes` URL and open an unknown path.
- [x] 1.4 Check the Site map board's routes when the board is supplied, and change the routes to match. Verify: the route list in the spec matches the board, or the mismatch is noted in the change's notes. Without the board, record "not checked" instead.

## 2. Tablet and phone layouts

- [x] 2.1 Add the tablet CSS: month cells hide the editor badge at 768 px and keep it on desktop. Verify: a test at mocked widths 768 and 1280 checks the badge class and its hidden rule.
- [x] 2.2 Add the phone Calendar tab: month or week strip, day list with the empty-day line and add control, and the visible legend. Verify: tests tap a day, see that day's events in time order, and find the legend at 390 px.
- [x] 2.3 Add the phone tab bar with Calendar and Changes links and the current-tab mark. Verify: tests at 390 px find both tabs, switch route and see the current mark.
- [x] 2.4 Add the shared `Sheet` component with focus trap, Escape and focus return, and use it for "Editing as" and the event form at phone width only. Verify: tests open and close each sheet, check focus return, and check the desktop path still opens the popover or dialog.
- [x] 2.5 Apply the Who sees what table to the parts of the page, and check the same markup and data at all widths. Verify: a test renders 1280, 768 and 390 px with one data set and finds the same events; the board table is compared when supplied.
- [x] 2.6 Apply the 44 px target rule under `(pointer: coarse)` to buttons, tabs, strip days and sheet controls, and add a no-sideways-scroll rule down to 320 px. Verify: a test checks each control's class carries the minimum size token, and the walkthrough in 4.3 checks 320 px.
- [x] 2.7 Add a contrast test that computes ratios of token colour pairs in the light and dark themes. Verify: the test fails on a pair below 4.5 to 1 for text or 3 to 1 for large text and icons, and passes after fixes.
- [x] 2.8 Docs task: add `wiki/responsive-layout/overview.md` (widths, routes, what shows where) and `wiki/responsive-layout/design.md` (starts with `## Current design`, with the breakpoints and visibility table); modify `wiki/_Sidebar.md` to list both pages, `wiki/Home.md` to link the new topic folder, and `CLAUDE.md` to add its routing row. Verify: run `python scripts/check_docs.py` and see it pass.

## 3. Shell states

- [x] 3.1 Add the empty state at every width. Verify: a test with a server mock that returns no events finds the message and add control and no error.
- [x] 3.2 Add `useConnection` and the offline banner with a retry control, keeping the last loaded data. Verify: tests fail a first read and a later read, and check the banner, the kept events and recovery after a retry.
- [x] 3.3 Disable add, save and delete controls while offline, with the reason in the message. Verify: a test goes offline and finds each control disabled and the message shown.
- [x] 3.4 Add the edit-clash state: on 409 keep the draft, show "Reload their version", reload the latest event and show the old text for copying, and handle a deleted event. Verify: tests with a mocked 409 cover keep draft, reload, save again, second clash and the deleted case, at desktop and at 390 px inside the sheet.
- [x] 3.5 Docs task: modify `wiki/responsive-layout/overview.md` to add the empty, offline and clash states with what the person can do in each, and modify `wiki/responsive-layout/design.md` to add the connection and clash flow in its `## Current design`. Verify: run `python scripts/check_docs.py` and see it pass.

## 4. Whole-issue checks

- [ ] 4.1 Confirm the five boards (tablet at 768 px, phone at 390 x 844 px, Site map, Who sees what, Shell states) and the three workflow boards are exported into the repo or otherwise supplied. Verify: the files are present. Fallback when they are not: verify against the specs at 1280, 768 and 390 px, mark the board comparison and 4.4 as not done, and do not call issue 1 done.
- [ ] 4.2 Walk through the workflow boards in the running page at 1280, 768 and 390 px: add or change an event, delete an event, and see what changed. Verify: each step matches its board, and each difference is fixed or listed.
- [x] 4.3 Walk through the states and tap targets by hand: empty, offline (stop the server), clash (save from two tabs) and a 320 px width in light and dark themes. Verify: the result is written down as checked or unchecked for each item.
- [ ] 4.4 Run the `ui-reviewer` agent on the artboards (exported boards, or screenshots of the running page if the boards are not supplied). Verify: its report has no open blocking finding, and findings that remain are listed.
- [x] 4.5 Run the whole Vitest suite and the docs check. Verify: `npm test` and `python scripts/check_docs.py` both exit with code 0.

## Results of group 4

The design boards were not supplied, so 4.1, 4.2 and 4.4 stay unchecked, as the fallback in 4.1 says. Issue 1 is not done until the user supplies the boards and someone compares the page with them.

- 4.1: the five boards and three workflow boards are not in the repo.
- 4.2: adding, editing and deleting an event and seeing the change worked at 1280, 768 and 390 px in Chromium. No step was compared with a board.
- 4.3: checked: empty, offline with the server stopped, clash between two tabs including a deleted event, and 320 px in light and dark themes. Unchecked: a real phone or tablet, and browsers other than Chromium.
- 4.4: `ui-reviewer` ran on screenshots of the running page. Its four blocking findings are fixed and were re-checked by screenshot in the main session, not by a second reviewer run. Its minor findings on button ranking, three add controls on an empty phone screen, the large checkbox on touch screens, raw values in the earlier text and the long Recent changes list are open.
