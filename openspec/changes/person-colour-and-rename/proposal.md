# Proposal

## Why

GitHub issue 13 adds a Settings screen where a person changes their own name and picks their own event colour. Today the server stores no colour, and only an admin can change a name. This change is the server half; the Settings screen is a later change that builds on this API.

## What Changes

- Store colours in a `colours` table and pair each name with at most one in `names_to_colours` (the user's design; both columns of the pairing are unique). Twelve fixed ids: blue, purple, coral, lime, pink, teal, amber, green, red, indigo, brown, slate. Two names cannot hold the same colour.
- Give existing names a default colour by position in id order; give a new name the first colour nobody holds.
- Add `PATCH /api/me`, open to every registered device, to rename the device's own name and pick its colour. A taken colour answers 409 `colour_taken` and lists the taken colours.
- Show each name's `colour` in the session `names` list and in the admin overview.
- Record a rename in the admin log with the old and new name (new action `name_renamed`).
- **BREAKING (additive fields only):** none for existing clients; responses gain a `colour` field, and the error code list gains `colour_taken`.

## Capabilities

### New Capabilities
- `person-colour`: each person's colour, its uniqueness, defaults, and a person renaming themselves and choosing a colour from their own device.

### Modified Capabilities
- `device-access`: the device state lists each name's colour.
- `admin-log`: a rename is recorded with the old and new name, by a member as well as an admin.

## Impact

- Code: `shared/src/index.ts` (colour ids, schemas, error code), `server/src/db.ts` (three migrations; the last moves colour into two tables), `server/src/names.ts`, `server/src/devices.ts`, `server/src/app.ts`, and their tests.
- API: new `PATCH /api/me`; new `colour` field on names; new error code `colour_taken`; new log action `name_renamed`.
- No web changes and no new dependencies.

Wiki pages:
- modified `wiki/calendar-server/reference.md`
- modified `wiki/calendar-server/design.md`
- modified `wiki/device-access/overview.md`
- modified `wiki/change-log/overview.md`
