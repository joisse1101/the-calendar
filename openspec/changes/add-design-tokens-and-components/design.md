# Design

## Context

See proposal.md for why. Change A fixes the stack (Node, SQLite, React with Vite, Vitest) and the repo layout, and this change adds files inside the client folder A creates. The design files are not in the repo, so token values are placeholders until the design system's token file is exported. Assumed: change A has set up Vitest for the client; if it has not, the first task adds testing-library and the jsdom test environment only.

## Goals / Non-Goals

**Goals:**

- One token file is the only place that holds a colour or size value.
- Swapping the placeholder values for the exported ones touches that file alone.
- Components work by keyboard, touch and screen reader without extra setup by their users.

**Non-Goals:**

- No calendar grid, event data or API calls.
- No working "Editing as" menu, only a placeholder.
- No component library dependency, and no CSS-in-JS.

## Decisions

### Tokens as CSS custom properties in one stylesheet

Tokens are CSS custom properties on the root, with the dark values under a `data-theme="dark"` attribute on the root element. Components reference them with `var(--name)`. This switches themes without re-rendering and without a JavaScript style system. The alternative, a JavaScript theme object, was rejected because it needs a provider and re-renders every component on a switch.

### Token names by role, not by colour

Names say what a value is for, such as text, surface, border, accent, focus and one pair per event category. A role name survives the swap to exported values even if the hues change. Colour names such as "blue" were rejected because they would lie after the swap.

### Theme logic

A small script in the page head reads the stored choice, or the device preference, and sets the attribute before first paint, so there is no flash. A React toggle then changes the attribute and writes the choice, wrapped in a try so blocked storage only loses persistence. The alternative, setting the theme in a React effect, was rejected because it flashes the wrong theme on load.

### Contrast test over a list of token pairs

A test file holds the list of text and background pairs, reads the real values from the token stylesheet for each theme, computes the WCAG contrast ratio with a short helper, and fails below 4.5:1. Reading the real file means the exported values are checked with no extra work. Focus ring pairs are checked at 3:1. The alternative, checking contrast in a browser tool, was rejected as slower and not runnable in unit tests.

### Semantic elements first

Button is a button, ViewSelector is a radio group, Switch is a button with the switch role and a checked state, and ConfirmDialog uses the native dialog element opened as modal, which gives focus containment and Escape handling. A native dialog under jsdom is only partly supported, so the tests stub the missing methods. Assumed: the native dialog is enough; if a test shows a gap in focus return, a few lines restore focus by hand.

### Tap size through a token

A size token sets the minimum target to 44 px and applies under the coarse-pointer media query, so desktop density stays compact. The test checks the rule in the stylesheet, because jsdom does no layout. Unchecked: real device measurement, which change E covers.

### Chip text for screen readers

EventChip renders the category name as text inside the chip. It is visible, and the chip styling never hides it. A hidden-text trick was rejected because sighted users who cannot tell colours apart need the word too.

## Risks / Trade-offs

- [Placeholder values differ from the real design] → Names are final, the contrast test guards the swap, and the proposal states the dependency.
- [jsdom cannot measure layout or fully run the dialog] → Test the stylesheet rules and stub the dialog methods; list layout checks as unchecked in the wiki page.
- [Exported tokens may use names that do not match] → Map them in the token file in one place and keep the component-facing names.
- [Inline script before first paint is blocked by a strict content security policy] → Assumed none is set by change A; check when A is applied.

## Open Questions

- Which categories the legend lists and their count come from change C; B ships a fixed example set that C replaces.
