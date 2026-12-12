# Proposal

## Why

Every screen of the shared calendar needs the same colours, sizes and building blocks, or each later change will invent its own and the screens will drift apart. This is change B of 5 that split GitHub issue 1; it builds on change A (foundations: Node, SQLite, React with Vite, Vitest, repo layout, API) and comes before C (events core), D (change log) and E (responsive layout and states), which all use what B delivers.

## What Changes

- Add one shared stylesheet of design tokens (named values for colour, spacing, type, radius and focus ring). Every screen uses token names and never a literal colour or size.
- Add a light theme and a dark theme, and a toggle that works on every screen and remembers the choice between visits.
- Add six React components: Button, ViewSelector (Month, Week, Day), Switch, EventChip, EditorBadge and ConfirmDialog.
- Add the page shell: a header, an "Editing as" menu placeholder (the menu itself arrives with a later change) and a legend of event categories that is visible on desktop and on a phone.
- Meet these accessibility requirements: text contrast of at least 4.5:1 in both themes, tap targets of at least 44 px on touch devices, a visible focus indicator, and a dialog that traps focus, closes on Escape and returns focus.
- An EventChip carries its category name as text, so a screen reader announces the category and colour is never the only signal.
- Add Vitest and testing-library tests, including a contrast test over the token pairs.
- Add wiki pages for the UI design.

### Dependency on the design files

The design files (a private design canvas named "Calendar" using the design system "The Calendar") are not in this repository. The real token values must come from the design system's token file once it is exported into the repo. Until then, the change ships placeholder tokens with the final names and values chosen only to pass the contrast check. Swapping in the exported values must change the token file alone, with no component edits, and the contrast test then re-checks them.

## Capabilities

### New Capabilities

- `design-tokens`: the token stylesheet, its names, the two themes and the contrast rules between token pairs.
- `theme-toggle`: switching between light and dark on every screen, and keeping the choice.
- `ui-components`: the six components and the page shell, with their accessibility behaviour.

### Modified Capabilities

None. No spec exists yet in openspec/specs/.

## Acceptance

These tie to the criteria of GitHub issue 1:

- Chip text: an EventChip shows its category name as text and passes the contrast ratio in both themes.
- Contrast: the contrast test fails the build when any listed token pair is below 4.5:1.
- Tap size: every interactive component is at least 44 px high and wide on touch devices.

## Impact

- Code: new stylesheet, theme logic and six components plus the shell in the client folder that change A creates; new tests beside them.
- Dependencies: testing-library packages added to the client's dev dependencies, installed inside the project only.
- Out of scope: event data, the month, week and day grids, the real "Editing as" menu, the change log, and responsive layout beyond the legend and tap targets (changes C, D and E).
- Depends on change A being applied first.

Wiki pages:

- added wiki/ui-design/overview.md
- added wiki/ui-design/design.md
- modified wiki/_Sidebar.md
- modified wiki/Home.md
- modified CLAUDE.md
