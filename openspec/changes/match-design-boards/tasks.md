# Tasks

## 1. Design tokens, fonts, widths and buttons

- [x] 1.1 Replace `web/src/styles/tokens.css` with the design system's tokens under their names, light and dark, and rename every use in `web/src` (`--tap` replaces `--target-min`); load the three fonts in `web/index.html`; apply the body and heading type. Verify with `npm test` (style, tokens and contrast tests updated to the new pairs, all passing).
- [x] 1.2 Set phone under 640 px (tablet 640 to 1023) in `breakpoints.ts` and every media query. Verify with the breakpoint, visibility and layout tests.
- [x] 1.3 Give `Button` the variants primary, default and danger, and fill the confirm dialog's delete in the danger colour; only the main action is primary. Verify with a Button test and a ConfirmDialog test.
- [x] 1.4 Docs task: modified wiki/ui-design/overview.md, modified wiki/ui-design/design.md. Verify: python scripts/check_docs.py passes.

## 2. Shared pieces

- [x] 2.1 Categories Work, Social, Home, Travel, Other (older ids show as Other with their text); `EventChip` as one line with dot, optional time and title on a tint, with the category in its accessible name; legend with dots and, on the calendar, "Ring on a badge: who last changed it". Verify with chip, legend and form tests and the contrast test.
- [x] 2.2 People list with colour slots and default "Alice Doe" in `web/src/lib/`; `EditorBadge` with initials, ring and sizes. Verify with editor and badge tests.
- [x] 2.3 `Switch` as a track and thumb with a small size (no large checkbox), and `ViewSelector` as a segmented row that takes its options. Verify with their tests and the touch-target test.
- [x] 2.4 Docs task: modified CLAUDE.md (the category list is fixed, the current state no longer says views are missing). Verify: python scripts/check_docs.py passes.

## 3. Desktop and tablet page

- [x] 3.1 Header as on the boards (wordmark, previous and next icons, period title, Today, view selector, "Editing as" menu with people and another-name field, dark mode icon, primary "Add event"), selected-day line, and Recent changes beside the calendar (under it on tablet). Verify with page, editor picker and theme tests.
- [x] 3.2 Month grid with round day numbers, badges (desktop only), "+N more" and legend; week columns with badge and first name; day rows with time, chip, category and "Last changed by"; empty messages as in the calendar-views delta. Remove the page-wide empty block. Verify with view tests.
- [x] 3.3 Change rows as in the recent-changes delta (50 entries, empty text, offline text on network failure), `/changes` showing the calendar on wide screens, and no separate board. Verify with recent-changes and route tests.
- [x] 3.4 Offline: "Refresh failed" in the header, the banner with Retry, writes stay usable. Verify with the shell-state tests.
- [x] 3.5 Docs task: modified wiki/calendar-views/overview.md, modified wiki/calendar-views/design.md, modified wiki/change-log/overview.md, modified wiki/change-log/design.md. Verify: python scripts/check_docs.py passes.

## 4. Phone page

- [x] 4.1 Phone header, "Editing as" strip opening the "Who is editing?" sheet with Cancel, Month or Week choice, "Dark" switch, day grid with dots and grid semantics, legend, selected-day list with badges, "Add event on <day>" footer and tab bar with icons; Changes tab with the lede, the list and the dark switch. Verify with phone layout, sheet and touch-target tests.
- [x] 4.2 Docs task: modified wiki/responsive-layout/overview.md, modified wiki/responsive-layout/design.md. Verify: python scripts/check_docs.py passes.

## 5. Event form, delete and clash

- [x] 5.1 Form with Title, Date, Time, All day switch and Category selector, "Saving as", board wording, "Save event" and "Delete event" ("Delete" on phone), end time derived, bottom sheet on phone. Verify with form and validation tests, including the kept length and all-day cases.
- [x] 5.2 Delete dialog wording, failure text, focus on Cancel and closing on a press outside; save failure text; clash banner naming who and when; readable "Your earlier text". Verify with dialog, form and shell-state tests.

## 6. Fixes from the design review

- [x] 6.1 Every shown event keeps its last-editor badge however long the log is: read older change-log pages until each shown event is found. Verify with a test holding more than 50 newer changes.
- [x] 6.2 Offline on a range not yet read, the grid and the add control stay, with no empty-day message. Verify with shell-state tests at phone and desktop width.
- [x] 6.3 Fix the minor spacing, weight, size and alignment differences the review listed. Verify with npm test and the review rerun.

## 7. Checks

- [ ] 7.1 Run `npm test`, `npm run build` and `python scripts/check_docs.py` and report each command, exit code and counts.
