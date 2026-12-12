# UI design

## Current design

This section says how the shared tokens, the theme and the components work and why. For the component list and how to change a token, see the [overview](overview.md).

### Token naming

Tokens are CSS custom properties in one stylesheet, `web/src/styles/tokens.css`, and every other stylesheet refers to them with `var(--name)`. The names are those of the design system "The Calendar", such as `--bg-main`, `--brand-accent` and `--event-work`, so a value in the design and in the code is found under one name. Mapping the new values onto the earlier placeholder names was passed over because the names are part of what was asked for. The app adds names only where the design system has none, such as the spacing scale. A test fails when any other stylesheet holds a literal colour or size, so the token file stays the only place for them.

### Theme approach

The dark values sit under a `data-theme="dark"` attribute on the root element, and the light values are the default. Switching the attribute changes every colour at once with no re-render and no JavaScript style system. A script in `web/index.html` sets the attribute before first paint from the stored choice or the device preference, so there is no flash of the wrong theme. A script in a React effect was passed over because it runs after the first paint. The toggle writes the choice inside a try block, so blocked storage loses only the memory between visits.

### Type

Headings use Newsreader and body text uses Inter, set once on the page in `web/src/components/PageShell.css`, and times in the change log use JetBrains Mono. The three fonts load from Google Fonts in `web/index.html`, as the design system says. Self-hosting them was passed over because it would add dependencies, so a visitor who cannot reach Google Fonts sees the system fallbacks.

### Contrast rule

A test holds a list of text and background pairs, reads the real values from the token file for each theme, computes the WCAG contrast ratio and fails below 4.5:1. An event tint is half transparent, so the test first mixes it over the card and page backgrounds and then checks the main text colour on the result. Control borders, accent outlines and the focus colour are checked at 3:1 on the card and page backgrounds. Reading the real file means a changed value is checked with no extra work, which is also why colours are written as hex. A browser-based contrast tool was passed over because it is slower and cannot run in the unit tests.

### Semantic elements

Button is a native button, ViewSelector is a radio group, Switch is a button with the switch role and a checked state, and ConfirmDialog uses the native dialog opened as modal, which gives focus containment and Escape handling. The dialog also traps Tab and restores focus to the opener by hand, because jsdom supports the native dialog only partly. The "Editing as" control is a placeholder that stays focusable with `aria-disabled` until the editor menu exists.

### Button variants

A view has one `primary` button, its main action, so that the eye finds it. A destructive action is quiet, as danger-coloured text, where it is offered, and bold, as a danger-coloured fill, only on the confirm step. ConfirmDialog takes a `destructive` flag because its confirm button is not always destructive: after a stale delete it reads "Reload".

### Tap size

The `--tap` token sets the minimum target to 2.75rem, which is 44 px, and each interactive component applies it under the coarse-pointer media query, and a Button is that tall with any pointer, as in the design. A test reads each stylesheet and checks the rule, because jsdom does no layout.

### Chip text

EventChip shows the category name as visible text, and the styling never hides it. A hidden-text trick was passed over because sighted users who cannot tell colours apart need the word too, and a screen reader then announces the category with no extra work.

## Checked and unchecked

Checked against the code and tests in `web/src/`. Unchecked: real device tap size, because the tests check the stylesheet rule and not a rendered size. Unchecked: the dialog's focus return in real browsers. Unchecked: nobody has compared the restyled screens with the design boards in a browser, or seen the fonts load.
