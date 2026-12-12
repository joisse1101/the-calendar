# UI design

The web screens share one set of design tokens (named colours, sizes and type), a light and a dark theme, and a small set of React components. This page lists them, says where the files are, and says how to swap in the exported design tokens. Everything is in the calendar web package under `web/`.

| I want to | Do this |
| --- | --- |
| Use a component | Import it from `web/src/components/index.ts`, see [Components](#components) |
| Change a colour or size | Edit `web/src/styles/tokens.css` only, see [Swap in the exported tokens](#swap-in-the-exported-tokens) |
| Switch the theme | Use the theme toggle, see [Theme toggle](#theme-toggle) |
| Run the web tests | Run `npm test` from the repo root |
| Start the web dev server | Run `npm run dev` from the repo root |
| Check the web build | Run `npm run build` from the repo root |
| Understand why it is built this way | Read the [design](design.md) |

## Folder layout

The UI code sits in three folders under `web/src/`.

- `web/src/styles/` holds `tokens.css`, the only file with literal colours and sizes, plus the token reader and the contrast and style-check tests.
- `web/src/theme/` holds `theme.ts`, the theme logic that reads, applies and saves the choice.
- `web/src/components/` holds each component with its own stylesheet and test, an `index.ts` that exports them all, and `categories.ts` with the example category list.

`web/index.html` holds a small script that sets the theme before the page paints.

## Components

Every component takes plain props and carries its own stylesheet. Each stylesheet uses token names only.

| Component | Props | What it is |
| --- | --- | --- |
| Button | All standard button attributes except `type`; the type is always `button` | A native button |
| ViewSelector | `value` (`month`, `week` or `day`), `onChange(view)` | A radio group for Month, Week and Day; arrow keys move the choice |
| Switch | `checked`, `onChange(checked)`, `label` | A button with the switch role that shows On or Off as text |
| EventChip | `title`, `category` (`meeting`, `task`, `holiday` or `personal`) | A chip that shows the title and the category name as visible text |
| EditorBadge | `name` | A small label with the name of the person who edited |
| ConfirmDialog | `open`, `title`, `confirmLabel`, `cancelLabel`, `onConfirm`, `onCancel` | A native modal dialog; Escape cancels, Tab stays inside, focus returns to the opener on close |
| ThemeToggle | none | The light and dark switch in the header |
| PageShell | `title`, `children` | The header (title, a disabled "Editing as" placeholder and the theme toggle), the content area and the legend |
| Legend | none | The list of event categories, shown on desktop and on a phone |

The category list in `web/src/components/categories.ts` is a fixed example set of four. Assumed: the events change replaces it with the real categories, because that change owns the event data.

## Tokens

Token names say what a value is for, never which colour it is. They are CSS custom properties on the root element.

- Colour roles: `--color-text`, `--color-text-muted`, `--color-surface`, `--color-surface-raised`, `--color-border`, `--color-accent`, `--color-accent-text`, `--color-focus`, `--color-danger` and `--color-danger-text`.
- Category pairs: `--color-cat-<category>-bg` and `--color-cat-<category>-text` for meeting, task, holiday and personal.
- Space: `--space-1` to `--space-6`, from 4 px to 32 px.
- Type: `--font-family`, `--font-size-sm`, `--font-size-md` and `--font-size-lg`.
- Shape and focus: `--radius-sm`, `--radius-md` and `--focus-ring-width`.
- Touch size: `--target-min`, 44 px.

The dark values sit under `:root[data-theme="dark"]` in the same file.

## Theme toggle

The toggle sets a `data-theme` attribute of `light` or `dark` on the root element and saves the choice in the browser's local storage under the key `calendar-theme`. On the next visit the script in `web/index.html` reads that choice, or the device's colour preference when nothing is saved, and sets the attribute before first paint so the page does not flash the wrong theme. When storage is blocked the toggle still works and only the memory between visits is lost.

## Swap in the exported tokens

The values in `web/src/styles/tokens.css` are placeholders chosen to pass the contrast check, because the design system's exported token file is not in the repo yet. To swap them in:

1. Replace the values in `web/src/styles/tokens.css`, keeping the names. When the export uses other names, map them to these names in that file.
2. Run `npm test` from the repo root.
3. Fix any contrast failure the test names, which lists the theme, the pair and the ratio.

No component changes, because components use token names only.

## Checked and unchecked

Checked by the tests in `web/src/`: the contrast of every listed token pair in both themes, that the stylesheets hold no literal colour or size, that each interactive component sets the 44 px target under the coarse-pointer rule, and the keyboard and screen-reader behaviour of each component under jsdom (a simulated browser).

Unchecked: tap size measured on a real device, because jsdom does no layout. The responsive-layout change covers that. Unchecked: the dialog's focus behaviour in every real browser, because the tests run it under jsdom with stubbed methods. Assumed: no content security policy blocks the inline theme script, because the foundations change sets none.
