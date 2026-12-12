# Design

## Context

Changes A to D give a desktop calendar: a Node and SQLite server, a React and Vite page, design tokens and components (B), month, week and day views with the event form and delete (C), and the change log with the "Editing as" name (D). Events carry a version, and a save with an old version gets a 409 reply (A). See proposal.md for why this change exists and the specs for the behavior.

The five design boards are private and not in the repo. Breakpoints, routes and the visibility table below are therefore assumed until the boards are available.

## Goals / Non-Goals

**Goals:**
- One component tree for all widths, so there is one set of tests and one data path.
- States (empty, offline, clash) as small shared components that any view can reuse.

**Non-Goals:**
- No new server endpoints, no data change, no push or live updates.
- No installable app or offline write queue: offline means writes are disabled.
- No new sign-in or per-user rules.

## Decisions

**CSS first, viewport check second.** Layout differences (tablet badge hidden, strip, tab bar, legend placement) use CSS media queries with change B's tokens. Only two things need script: choosing bottom sheet or dialog, and the week or month strip. For these a small `useViewport` hook reads `matchMedia`. Alternative: separate phone components. Rejected because the proposal requires shared markup and it doubles tests.

**Breakpoints.** Phone is up to 599 px, tablet is 600 to 1023 px, desktop is 1024 px and up. Assumed: the boards fix only 768 and 390 px, so these edges are ours. They live as tokens in one place.

**Routes.** `/` is the calendar, `/changes` is the change log, and an unknown path falls back to `/`. A date and view stay in query parameters, so a reload keeps them. Assumed: the Site map board matches; check it when exported. On desktop and tablet `/changes` shows the log as in D. On phone it is the Changes tab.

**Tab bar is navigation, not new data.** The tab bar renders links to the two routes and shows only at phone width. Alternative: client-side tab state. Rejected because routes give reloads and back-button for free.

**Bottom sheet.** One `Sheet` component wraps the "Editing as" picker and the event form. At phone width it docks to the bottom with a focus trap, Escape to close and focus return. At wider widths the same content uses the desktop popover or dialog from C and D. Alternative: a third-party sheet library. Rejected to avoid a new dependency.

**Visibility table.** A single table (part by width) in `wiki/responsive-layout/design.md` and mirrored as CSS classes drives what shows. Parts do not depend on the person, since there is no sign-in.

**Shell state as a small state machine.** A `useConnection` hook sets `online` or `offline` from read results and the browser online events, and a retry control re-runs the read. While offline, a shared `disabled` flag passes to the add, save and delete controls, with one message explaining why. Alternative: disable per request failure only. Rejected because the person could not tell why controls stopped.

**Edit clash.** On a 409 the form keeps the draft and shows the clash banner. "Reload their version" fetches the event, replaces the form with it and keeps the old draft text in a read-only block for copying. A second 409 repeats the flow. If the fetch returns not found, the banner says the event was deleted. No merge logic.

**Touch targets and contrast.** A token sets a 44 px minimum for controls under `(pointer: coarse)`. Contrast is checked by a test that reads token colour pairs and computes the ratio for both themes, so it does not depend on a browser.

**Verification against boards.** The final walkthrough steps through the three workflow boards in the running page at 1280, 768 and 390 px. The `ui-reviewer` agent runs on the artboards (the exported board images) after the walkthrough.

## Risks / Trade-offs

- [Boards not supplied] → The tasks name the export as a dependency. Fallback: verify against the specs and widths, record the board comparison and the `ui-reviewer` run as not done, and keep issue 1 open.
- [Assumed breakpoints and routes differ from the boards] → Keep them in one place so a fix is one edit.
- [jsdom does not do layout, so CSS rules are not tested for real] → Test behavior that depends on `matchMedia` with mocks, test CSS through class and token checks, and cover real layout in the manual walkthrough. Unchecked: nobody has run the page in a real phone browser.
- [Draft text lost on reload choice] → The old text stays visible for copying.
- [Offline detection can be wrong, since the browser online flag lies] → Trust failed reads over the flag, and retry on demand.

## Notes

- Site map board routes: not checked (board not supplied); routes assumed `/` and `/changes`.
