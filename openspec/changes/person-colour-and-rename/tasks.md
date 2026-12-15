# Tasks

## 1. Shared definitions

- [x] 1.1 In `shared/src/index.ts` add `COLOUR_IDS`, `colourSchema`, a shared name-text rule used by `nameInputSchema`, `meUpdateSchema` (`name?`, `colour?`, at least one), `colour` on `sessionNameSchema` and `adminNameSchema`, `name_renamed` in `adminActionSchema`, `colour_taken` in `errorCodeSchema`. Verify with new tests in `shared/src/index.test.ts` (twelve ids, unknown colour rejected, empty update rejected, name trimmed) passing via `npm test -- shared/src/index.test.ts`.

## 2. Database

- [x] 2.1 Add migration 8 in `server/src/db.ts`: create `colours` (seeded from `COLOUR_IDS` in order) and `names_to_colours` (`name_id` primary key, `colour_id` UNIQUE), and pair existing names with default colours by id order (none past the twelfth). Then migration 9 rebuilds `admin_log` with `name_renamed`, `old_name`, `new_name`. Verify in `server/src/db.test.ts`: seeded rows equal `COLOUR_IDS` in order, defaults for 3 and 13 names, inserting the same `name_id` twice throws, inserting the same `colour_id` twice throws, an upgrade from the version before keeps existing rows, a fresh database has the newest `user_version` and no `names.colour` column, existing log rows kept, `name_renamed` row accepted.

## 3. Server behaviour

- [x] 3.1 In `server/src/names.ts` read colours through `LEFT JOIN names_to_colours` and `LEFT JOIN colours`, give `addName` the first free colour, return `colour` from names, and add `updateOwnProfile` (rename and colour in one transaction, case-insensitive duplicate check ignoring own row, `ColourTakenError` with the taken colours, rename log row, no row when unchanged). Verify with tests in `server/src/names.test.ts` for each scenario of `person-colour` and `admin-log`.
- [x] 3.2 In `server/src/devices.ts` add `colour` to session names (read through the same joins) and export a function that builds the registered state for a device. Verify in `server/src/devices.test.ts`.
- [x] 3.3 In `server/src/app.ts` add `PATCH /api/me`, map `ColourTakenError` to 409 `colour_taken` with `takenColours`, and list `colour` in the admin overview and added names. Verify in `server/src/app.test.ts`: member rename, free colour, taken colour 409 body, name_taken 409, 400 cases, blocked/unregistered device refused, admin overview and session carry colours, log shows "old to new".

## 4. Docs

- [x] 4.1 Docs task: modify `wiki/calendar-server/reference.md` (new route, fields, error code, action), `wiki/calendar-server/design.md` (the two colour tables and rename log decisions), `wiki/device-access/overview.md` (a person can rename and pick a colour), `wiki/change-log/overview.md` (rename entry). Verify with `python scripts/check_docs.py`.

## 5. Integration

- [x] 5.1 Run `npm run build` and `npm test` from the repo root and verify both exit 0.
