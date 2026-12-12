# Proposal

## Why

The calendar was built before the design could be read, so it uses placeholder colours and sizes, guessed layouts and guessed wording. Issue 1 requires the screens to match the design canvas and the design system "The Calendar", checked with the `ui-reviewer` agent.

## What Changes

- Replace the placeholder tokens with the design system's tokens, under their names, with its three fonts, in light and dark.
- **BREAKING**: categories become Work, Social, Home, Travel and Other. Events saved with an older category still show, in the Other style with their own text.
- Buttons get three variants (primary, default, danger). Only the main action is primary, and confirming a delete is filled in the danger colour.
- EditorBadge becomes initials in a ring of the person's colour, shown where the boards put it.
- "Editing as" becomes a menu of people (a sheet titled "Who is editing?" on a phone), with a way to type another name. A visitor with no stored choice edits as Alice Doe.
- Desktop and tablet get the board's header, month, week and day layouts, Recent changes panel and legend. `/changes` shows the same page there.
- Phone gets the month or week strip with dots, the day list, the footer add button, the tab bar with icons and a dark mode switch. The phone width becomes under 640 px.
- The event form has Title, Date, Time, All day and Category, with "Saving as" and the board's messages. The end time is no longer typed: an edit keeps the event's length.
- Shell states match the board: one empty message per view, an offline banner with Retry that keeps add and save usable, and a clash banner that names who changed the event.
- Fix the known findings: every button looking primary, three add controls on an empty phone screen, a large "All day" checkbox, raw date values under "Your earlier text", and a wrong offline message on the Changes tab.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-tokens`: the design system's values are now the tokens.
- `ui-components`: button variants, badge, chip, switch, confirm dialog, page shell and categories.
- `calendar-views`: month, week and day content, titles and empty states.
- `event-editing`: form fields, validation and failure messages, no placeholder editor name.
- `event-deletion`: dialog wording and failure message.
- `editor-name`: menu of names and the default name.
- `shell-states`: empty, offline and clash states.
- `responsive-layout`: widths, phone layout, header per width.
- `recent-changes`: row content, panel length, no separate board.

## Impact

- Code: `web/` only, plus `web/index.html` (fonts from Google Fonts). No change to `server/` or `shared/`, so the API, the database and the conflict rule are unchanged.
- Dependencies: none added.
- Not built, listed as open points in design.md: a "Save mine" choice on a clash, change details such as "09:00 to 10:00" in the log, and sign-in.

Wiki pages:

- modified wiki/Home.md
- modified wiki/ui-design/overview.md
- modified wiki/ui-design/design.md
- modified wiki/calendar-views/overview.md
- modified wiki/calendar-views/design.md
- modified wiki/change-log/overview.md
- modified wiki/change-log/design.md
- modified wiki/responsive-layout/overview.md
- modified wiki/responsive-layout/design.md
- modified CLAUDE.md
