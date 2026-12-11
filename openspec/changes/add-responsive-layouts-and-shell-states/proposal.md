# Proposal

## Why

Changes A to D build the calendar for a desktop screen. The same page must also work on a tablet (768 px wide) and a phone (390 x 844 px), and it must say clearly what is happening when there is no data, no network, or an edit clash. Without this, the shared calendar is hard to use on the devices people carry, and the first failed save or lost connection leaves people guessing. This is change E of 5 and the last one for GitHub issue 1.

## What Changes

- Add a tablet layout: the desktop page at 768 px, with month cells that leave out the per-event editor badge.
- Add a phone layout: a month or week strip, a day list, and a tab bar with Calendar and Changes tabs. The "Editing as" picker and the event form open as bottom sheets. The colour legend stays visible.
- Phone and tablet use the same markup and the same data as desktop. Only CSS (and a viewport check where CSS cannot do it) changes what shows.
- Set the routes from the Site map board and the rule for which parts show at which width from the Who sees what board.
- Add shell states: empty calendar, offline (reads fail, writes are disabled with a message), and the edit-clash state. On a 409 reply the clash state shows the person's unsaved text and offers "Reload their version".
- Make touch targets at least 44 px on touch screens, and keep text contrast acceptable in both themes at every width.
- Walk through the three workflow boards (add or change an event, delete an event, see what changed) in the running page.
- Run the `ui-reviewer` agent on the artboards before the whole issue is called done.
- Tests with Vitest and testing-library, using width mocks.

The design boards (tablet, phone, Site map, Who sees what, Shell states) are private and not in the repo. See Impact for the dependency this creates.

## Capabilities

### New Capabilities
- `responsive-layout`: how the one page adapts at desktop, tablet and phone widths, the routes, which parts show at which width, tap target size and contrast.
- `shell-states`: the empty, offline and edit-clash states of the page and what the person can do in each.

### Modified Capabilities
<!-- None: openspec/specs/ holds no capability that this change edits. Changes A to D add their own specs. -->

## Impact

- Code: the React shell and the CSS of the pages built by changes A to D; the tab bar, bottom sheet and state banners are new components built on change B's tokens and components. No server or database change. The edit clash uses the 409 reply that change A already returns.
- Depends on changes A to D. The change log view (D) and the "Editing as" control (D) and the event form (C) must exist first.
- Dependency on the boards: the private boards must be exported into the repo (for example under a git-ignored or approved folder) or otherwise supplied before verification. Fallback when they are not: verify against the written requirements in the specs and the widths 768 and 390 x 844, mark the board comparison and the `ui-reviewer` run as not done, and do not call issue 1 done.
- Tests: Vitest and testing-library, with mocked viewport widths.

Wiki pages:
- added `wiki/responsive-layout/overview.md`
- added `wiki/responsive-layout/design.md`
- modified `wiki/_Sidebar.md`
- modified `wiki/Home.md`
- modified `CLAUDE.md`
