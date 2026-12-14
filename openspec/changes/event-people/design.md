## Context

See proposal.md - Why. The look comes from the design files in `.scratch/calendar-redesign-design/` (`Main.dc.html`, `Tablet.dc.html`, `Mobile.dc.html`, `app/calendar.js`, `app/app.css`). They are the source of truth for layout, wording and states. `app/calendar.js` names people by text ids and its chip, picker and dot components are the model to translate, not to copy.

Today `events` has a `category` column, the session answers `names: string[]`, and `colourSlot` picks a colour from a name's place in that list.

## Goals / Non-Goals

**Goals:**

- One rule, in `shared/`, for what a submitted list of people is stored as, used by the server and the mock server.
- A schema that change 2 can rebuild `events` under without touching the people rows.

**Non-Goals:**

- End times, multi-day bars and lanes, and repeats (changes 2 and 3).
- Filtering on the server. Ranges are small and the browser already holds them.
- Showing people in the change log.

## Decisions

### Stored form

`event_people (event_id INTEGER NOT NULL, name_id INTEGER NOT NULL REFERENCES names (id), PRIMARY KEY (event_id, name_id))`. It has no foreign key to `events`, because change 2 rebuilds that table and dropping the old one would fire the key. `events.ts` deletes the rows in the same transaction as the event, and `events.id` is `AUTOINCREMENT`, so an id is never reused. No rows means Everyone, so existing events need no data step. Category goes with `ALTER TABLE events DROP COLUMN category`. Each is its own new schema step; earlier steps are not edited.

A JSON column on `events` was passed over because it cannot refer to `names`.

### Wire form

`people: number[]` on the event and on both write bodies, required, unique ids in ascending order in answers, at most 100 entries accepted. Required, so that a client that forgets it cannot turn an event into Everyone by accident.

### Normalising a list of people

`shared/` exports one function that takes the submitted ids, the ids the event already has (none for a new one) and the names, and returns the ids to store or the reason to refuse:

1. Duplicates are dropped and the ids sorted.
2. A list equal to the stored one is kept as it is. An edit of the title therefore never changes who the event is for, even after names were added or disabled.
3. An unknown id is refused.
4. A disabled name is refused unless the event already had it.
5. A list that is exactly the set of enabled names is stored as empty (Everyone).

The server answers a refusal with 400 and a message that starts with `people:`, the same shape as a schema error. It runs inside the write's transaction. The version check comes first, so a stale edit answers 409 and not 400.

### Session and names in the web page

The registered state becomes `{ status, nameId, name, isAdmin, names: [{ id, name, isDisabled }] }`, names in id order. The order is the same as today's, so every colour stays. `colourSlot` keeps working from the list of name strings for the badges.

The session is read once, so another admin can add or disable a name while a page is open. The page asks for the session again when an event names an id it does not know, and when a save is refused with a `people:` message. In the second case the form says "The list of names changed. Check who this is for and save again.". The refresh answers later, so the form does not prune in the error handler: the selection it shows and sends is always its chosen ids without the disabled names the event did not already have, worked out from the current session on each render. An unknown id shows as "Someone" until the session answers.

### Marks, colours and words

A pure module in `web/src/lib/` gives, for a list of ids: the colour class (`p0`..`p3` for one name by its place in id order mod 4, `p-all` for Everyone, `p-many` for several), the marks (a group icon for Everyone, else up to three marks and "+N" for the rest) and the words ("Everyone", or first names joined by commas). `p0`..`p3` use the same colours as `--editor-0`..`--editor-3`, so a person's mark matches their badge.

A mark is the first letter of the name. When another name starts the same way, ignoring case, the mark takes the shortest prefix that differs, or the whole name when the name is itself the start of another; a prefix that would end on a space runs on to the next character ("Jane" and "Jane Doe" give "Jane" and "Jane D"). The comparison is against every name, disabled ones included, so a mark does not change when a name is disabled. The mark grows to fit. Names that share a first name are written in full in words. The marks carry the full names as `title` and accessible name. Colour is never the only cue: forms and lists show names, and every chip announces them.

### The chip

`EventChip` takes `title`, `people`, optional `time` and `stacked` instead of `category`. As the design does, month cells stack marks and time above the title for a timed event and use one line for an all-day one, week chips always stack, the day view row uses one line with the names in a column of their own, and the phone list stacks with "<time> · <names>". The button's accessible name is "<title>, <time or All day>, <names>". The chip background is the person colour at 18%. The contrast test mixes each of the six colours (`p0`..`p3`, `p-all`, `p-many`) at 0.18 over the card and over the outside-month cell in both themes and checks the title and time text; where muted time text falls below 4.5:1 on a tint, the time uses `--text-main`.

### Picker and filter

One `PeoplePicker` serves the form and the filter: Everyone, Just me, a divider, then a toggle per name, each with `aria-pressed`. With Everyone chosen every enabled name shows as pressed. Choosing all or none of them means Everyone. It offers enabled names; the form also offers the disabled names the event already has.

The filter lives in `CalendarPage`, which works out the shown events once and passes them to the views and to the `SelectedDay` line above them, so counts, empty messages and phone dots follow it. The editor lookup and the unknown-id check keep using every event read, and changing the filter reads nothing. It is kept in `localStorage` under one key as a list of ids. Reading it drops ids that are unknown or disabled; an empty or complete list is Everyone; a storage that throws leaves the filter for the visit only, as the theme does.

### Phone

The row under the name strip holds the Month or Week choice and a "Showing: <names>" button with the marks, which opens a sheet "Whose calendar" with the picker labelled "Show events for" and a "Done" button. The "Dark" switch moves into the name strip through a slot on `DeviceAccount`; it stays on both tabs, although the design draws it on the Calendar tab only, so that no tab loses it.

A day in the grid shows one dot per event in its people's colours, split for several, drawn long for Everyone, with "+N" when they do not fit the cell. A timed event that spans days (possible today) keeps a dot on each of them. The day's accessible name ends with who its events are for.

### Editor badges

The design files draw no editor badge in the month, week or phone list, where the badge would be a second coloured initial beside the people marks. They are removed there. The day view keeps the badge and "Last changed by", and the edit form's "Saving as" line gains "Last changed by <first name>", both from the same change-log lookup.

## Risks / Trade-offs

- [The upgrade deletes category data for good] → the deployment page says a return to an earlier release needs a restore.
- [An open old page is refused after the update] → a reload loads the new page; the server serves page and API together.
- [A disabled name's events drop out of a filtered view] → intended; they show under Everyone.
- [Long prefixes make wide marks, for example "Alice D" and "Alice S"] → accepted; names in a family are usually short and differ early.

## Migration Plan

The two schema steps run when the new server starts. Roll back by restoring the backup taken before the update.
