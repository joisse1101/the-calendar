# UI design

## Current design

This section says how the shared tokens, the theme and the components work and why. For the component list and how to swap tokens, see the [overview](overview.md).

### Token naming

Tokens are CSS custom properties in one stylesheet, `web/src/styles/tokens.css`, and every other stylesheet refers to them with `var(--name)`. Names say what a value is for, such as text, surface, border, accent, focus and one background and text pair per event category. A role name stays true when the real design values replace the placeholders even if the hues change, while a name such as "blue" would lie after the swap. A test fails when any other stylesheet holds a literal colour or size, so the token file stays the only place for them.

### Theme approach

The dark values sit under a `data-theme="dark"` attribute on the root element, and the light values are the default. Switching the attribute changes every colour at once with no re-render and no JavaScript style system. A script in `web/index.html` sets the attribute before first paint from the stored choice or the device preference, so there is no flash of the wrong theme. A script in a React effect was passed over because it runs after the first paint. The toggle writes the choice inside a try block, so blocked storage loses only the memory between visits.

### Contrast rule

A test holds a list of text and background pairs, reads the real values from the token file for each theme, computes the WCAG contrast ratio and fails below 4.5:1. The focus colour on both surfaces is checked at 3:1. Reading the real file means exported values are checked with no extra work. A browser-based contrast tool was passed over because it is slower and cannot run in the unit tests.

### Semantic elements

Button is a native button, ViewSelector is a radio group, Switch is a button with the switch role and a checked state, and ConfirmDialog uses the native dialog opened as modal, which gives focus containment and Escape handling. The dialog also traps Tab and restores focus to the opener by hand, because jsdom supports the native dialog only partly. The "Editing as" control is a placeholder that stays focusable with `aria-disabled` until the editor menu exists.

### Tap size

A token sets the minimum target to 44 px, and each interactive component applies it under the coarse-pointer media query, so desktop density stays compact. A test reads each stylesheet and checks the rule, because jsdom does no layout.

### Chip text

EventChip shows the category name as visible text, and the styling never hides it. A hidden-text trick was passed over because sighted users who cannot tell colours apart need the word too, and a screen reader then announces the category with no extra work.

## Checked and unchecked

Checked against the code and tests in `web/src/`. Unchecked: real device tap size, because the tests check the stylesheet rule and not a rendered size. Unchecked: the dialog's focus return in real browsers. Assumed: the placeholder token values differ from the real design, because the exported token file is not in the repo yet, so the contrast test must be re-read after the swap.
