# Design

## Context

The source is the design canvas "Calendar" (boards for desktop, tablet, phone, site map, who sees what, shell states and three workflows) and the design system "The Calendar". See proposal.md for the motivation. All work is in `web/`.

## Goals / Non-Goals

**Goals:** the running page matches the boards in layout, wording, states and interactions at 1440, 768 and 390 x 844 px, light and dark.

**Non-Goals:** server or schema changes, sign-in, filtering or paging the change log.

## Decisions

- **Token names come from the design system** (`--bg-main`, `--text-main`, `--brand-accent`, `--event-work`, `--tap` and so on). `--tap` replaces `--target-min`. Values are written as 6-digit or 8-digit hex so the contrast test can read them. A pair below 4.5:1 is changed by the smallest step that passes and noted in the token file. Alternative, mapping old names onto new values, was rejected because issue 1 asks for the token names.
- **Fonts load from Google Fonts** in `web/index.html`, as the design system says, with system fallbacks. Self-hosting would add dependencies.
- **Breakpoints:** phone under 640 px, tablet 640 to 1023, desktop 1024 and up (Site map and Who sees what boards).
- **The form sends the same API fields.** `end` is derived: one hour after the start for a new timed event, the old length for an edit. An all-day event runs from 00:00 to 23:59 and keeps its number of days.
- **People list:** the four sample people on the boards are a constant in `web/src/lib/`, with a fixed colour slot each. A stored or logged name outside the list gets a slot from its characters. The menu keeps an "Another name" field, because the `editor-name` spec lets a visitor enter one.
- **Offline no longer disables writes** (Shell states board, case 1). A write then fails with the save or delete failure message. A read with no answer still sets the offline state.
- **Clash banner:** after a 409 the client reads the change log once to name who changed the event and when. "Reload their version" stays the only choice.
- **`/changes` on tablet and desktop** shows the calendar page with its panel. On a phone it is the Changes tab. The panel and the tab show the newest 50 entries.
- **Last editor of each shown event** is taken from those 50 and, for events not among them, from older pages of the log (`before`, 200 a page, at most 10 pages), so the server is unchanged. An event whose newest change is older than that shows no badge.
- **Keyboard grid stays:** month cells keep the arrow-key focus the spec requires; the day number is styled as the board's round button.

## Where the boards and the issue or the server differ (open points)

| Point | What was done | Open question |
| --- | --- | --- |
| Shell states case 3 offers "Save mine" (marked proposed, not decided) | Not built; the server still refuses a stale save | Allow a deliberate overwrite? |
| The log sample reads "Market day, 09:00 to 10:00" and "added X on 12 Dec" | Rows read "name, verb, title"; the server stores no detail | Store what changed? |
| The people list is sample data | A constant list plus "Another name" | Where should the real list come from, and is sign-in wanted? |
| The boards have one Date and no end | As drawn; the length is kept on edit | Should multi-day or end time be editable? |
| The phone Changes tab has no dark mode control | The issue asks for the toggle on every screen, so it is there too | None |
| Older changes and filtering are "not designed yet" | Newest 50 only | How far back? |

## Risks / Trade-offs

- [The restyle touches most tests] → change a test only where the wording or structure it checks changed, and keep the behaviour it checks.
- [Offline writes can now be attempted] → the form and dialog stay open with everything typed.
- [Two-letter badges on small screens] → the badge has the full name as its accessible name.

## Design review result

The final `ui-reviewer` run found no blocking difference. Left as they are:

- Spacing of 2 to 18 px: week column header and event rows, day box height, legend gaps, the "Editing as" button and strip, the phone "Today" button and day-list rows.
- With a mouse the confirm dialog buttons are 37 px tall (board 44); on touch they are 44. Its title is 17.5 px at 600 (board 16.8 at 700).
- An empty title also gives the field a red border, and the form focuses the title when it opens, both for accessibility.
- "Your earlier text" after a reload is on no board; the spec asks for it.
- Offline with nothing read, the Recent changes panel is empty below its intro; no board draws this.
