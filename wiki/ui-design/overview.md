# UI design

The web screens share one set of design tokens (named colours, sizes and type), a light and a dark theme, and a small set of React components. The tokens, their names and the three fonts come from the design system "The Calendar". This page lists them, says where the files are, and says how to change a token. Everything is in the calendar web package under `web/`.

| I want to | Do this |
| --- | --- |
| Use a component | Import it from `web/src/components/index.ts`, see [Components](#components) |
| Change a colour or size | Edit `web/src/styles/tokens.css` only, see [Change a token](#change-a-token) |
| Switch the theme | Use the "Dark mode" switch in Settings, see [Theme toggle](#theme-toggle) |
| Run the web tests | Run `npm test` from the repo root |
| Start the web dev server | Run `npm run dev` from the repo root |
| Check the web build | Run `npm run build` from the repo root |
| Understand why it is built this way | Read the [design](design.md) |

## Folder layout

The UI code sits in three folders under `web/src/`.

- `web/src/styles/` holds `tokens.css`, the only file with literal colours and sizes, plus the token reader and the contrast and style-check tests.
- `web/src/theme/` holds `theme.ts`, the theme logic that reads, applies and saves the choice.
- `web/src/components/` holds each component with its own stylesheet and test, and an `index.ts` that exports them all.

`web/index.html` holds a small script that sets the theme before the page paints, and the stylesheet link that loads the fonts.

## Components

Every component takes plain props and carries its own stylesheet. Each stylesheet uses token names only.

| Component | Props | What it is |
| --- | --- | --- |
| Button | All standard button attributes except `type`, plus `variant` (`primary`, `default` or `danger`) | A native button, see [Button variants](#button-variants) |
| IconButton | All standard button attributes except `type` | A borderless button that holds one icon and needs a label |
| ViewSelector | `value`, `onChange`, and optional `options`, `label`, `showLabel` | A row of choices as a radio group; Month, Week and Day unless `options` says otherwise, and the admin page uses it for its own choices |
| Switch | `checked`, `onChange(checked)`, `label`, optional `size`, `disabled` | A track and thumb with the switch role; a disabled one shows its setting and cannot be moved |
| EventChip | `title`, `people`, optional `time`, `stacked`, `repeats` and `isBlank` | The marks, the time and the title on a tint of the colour of who it is for, on one line or with the marks and time above the title, and a repeat mark at the end of the line (or of the top row) when `repeats` is set; a blank one is the tint alone, for a day under a month bar or an empty row |
| PeopleMarks | `people` | A group icon for Everyone, or up to three circles with letters and "+N", announced with the full names |
| PeoplePicker | `label`, `value`, `onChange(people)`, optional `alsoOffered`, `isStacked` | Everyone, Just me and a toggle for each enabled name; `alsoOffered` adds disabled names an event already has, and `isStacked` puts the label on its own row without the divider, as in the event form |
| EditorBadge | `name`, optional `size` | Initials in a ring of that name's stored colour (neutral when it has none), with the full name for screen readers |
| ProfileControl (in `web/src/settings/`) | optional `onOpenAdmin` | The header pill with the badge, "This device" and the name; it opens the Settings dialog, through a menu for an admin |
| ConfirmDialog | `open`, `title`, `confirmLabel`, `cancelLabel`, `onConfirm`, `onCancel`, and optional `busy`, `busyText`, `destructive`, `message`, `error` | A native modal dialog; Cancel has the focus, and Escape or a press outside cancels |
| Sheet | `title`, `onClose`, `children`, optional `hasCloseButton` | A panel that slides up from the bottom of a phone screen |
| TabBar | `current`, `isAdmin`, `onNavigate`, `onOpenAdmin` | The phone's Calendar, Changes and Settings tabs |
| OfflineBanner | `onRetry` | The "cannot reach the server" message with Retry |
| PageShell | see `PageShell.tsx` | The header, the content area and the side panel |

A badge's colour is the colour its name stores, which the person picks in [Settings](../settings/overview.md#pick-your-colour), see the [device access design](../device-access/design.md#badge-colours-follow-the-names).

## Button variants

Only the one main action of a view is `primary`, which means "Add event" on the calendar page and "Save event" in the event form. A `danger` button is text in the danger colour, such as "Delete event" in the form. Every other button is `default`. The confirm button of a ConfirmDialog is filled in the danger colour when `destructive` is set, as it is for a delete.

## Date and time fields

The event form lays its date and time fields out in two columns. A timed event has three fields, so "Date" takes a row of its own above "Starts" and "Ends". An optional field marks its label "(optional)" and has a "Clear" button on the same line. The button is no taller than the label, its hit area around it reaches the `--tap` size, and it is hidden but keeps its place while the field is empty. What the fields do is in the [calendar views overview](../calendar-views/overview.md#add-or-edit-an-event).

## Tokens

Token names are the design system's names and say what a value is for. They are CSS custom properties on the root element.

| Group | Tokens |
| --- | --- |
| Surfaces | `--bg-main` (page), `--bg-surface` (cards), `--bg-surface-hover`, `--bg-overlay` (menus and sheets), `--bg-glass` (header and tab bar) |
| Text | `--text-main`, `--text-muted`, `--text-dim`, `--text-on-accent` |
| Brand | `--brand-accent`, `--brand-hover`, `--brand-active`, `--brand-text` and related `--brand-*` names |
| Status | `--color-danger`, `--color-success`, `--color-info`, `--color-warning` |
| Borders and inputs | `--border-subtle`, `--border-color`, `--border-focus`, `--input-bg`, `--input-border` |
| People and changes | `--person-<colour>` for the twelve stored colours and `--person-none` (one person's badge, mark, tint and dot), `--brand-accent` for Everyone, `--muted-ink` for several people, `--change-added`, `--change-edited`, `--change-removed` |
| Shape and size | `--tap` (the 2.75rem touch target), `--radius-md`, `--radius`, `--header-h`, `--tabbar-h`, `--shadow-sm` to `--shadow-lg` |
| Type | `--font-family-display` (Newsreader), `--font-family-body` (Inter), `--font-family-mono` (JetBrains Mono), `--font-xs`, `--font-sm` |

The bars of the phone's day grid have their own sizes, the `--band-*` and `--dots-under-*` names, and `--band-mix` and `--band-ink-mix` say how much of a person's colour a bar's tint and initials take in each theme.

The design system has no spacing scale or larger type steps, so the file also holds the app's own `--space-1` to `--space-6` (4 px to 32 px), `--font-size-md`, `--font-size-lg`, `--font-size-xl` and a few layout sizes. The dark values sit under `:root[data-theme="dark"]` in the same file.

The fonts load from Google Fonts through the link in `web/index.html`, and each font token ends in system fallbacks.

## Theme toggle

The only control is the "Dark mode" switch in the Appearance section of Settings, see [Settings](../settings/overview.md#dark-mode). It sets a `data-theme` attribute of `light` or `dark` on the root element and saves the choice in the browser's local storage under the key `calendar-theme`. On the next visit the script in `web/index.html` reads that choice, or the device's colour preference when nothing is saved, and sets the attribute before first paint so the page does not flash the wrong theme. When storage is blocked the toggle still works and only the memory between visits is lost.

## Change a token

`web/src/styles/tokens.css` holds the design system's values. To change one:

1. Edit the value in `web/src/styles/tokens.css`, keeping the name, and write colours as 6 or 8 digit hex.
2. Run `npm test` from the repo root.
3. Fix any contrast failure the test names, which lists the theme, the pair and the ratio.

A design value changes only when a listed text pair would fall below 4.5:1, by the smallest step that passes, with the design value noted in a comment beside it. One value differs from the design: in the light theme the initials on a phone bar take 59% of the person's colour and not 68%, which reached only 3.8 to 1 on another person's tint. No component changes, because components use token names only.

## Checked and unchecked

Checked by the tests in `web/src/`: the contrast of every listed token pair of the title and time text on each of the six chip tints, of the title and initials on the tints of the phone's bars, that the stylesheets hold no literal colour or size, that each interactive component sets the `--tap` target under the coarse-pointer rule, and the keyboard and screen-reader behaviour of each component under jsdom (a simulated browser).

Unchecked: the contrast of the repeat mark in the muted colour on each chip tint, and its look in a real browser. Unchecked: tap size measured on a real device, because jsdom does no layout. The responsive-layout change covers that. Unchecked: the dialog's focus behaviour in every real browser, because the tests run it under jsdom with stubbed methods. Assumed: no content security policy blocks the inline theme script, because the foundations change sets none.
