# Tasks

Run the commands from the root of this worktree. When `node_modules` is missing there, run `npm ci` and `npm run build` first.

## 1. Upgrade step, not yet switched on

- [x] 1.1 Let a schema step in `server/src/db.ts` be a function as well as SQL text, run in the same transaction as the version number. Verify: a test in `server/src/db.test.ts` shows a function step that throws leaves the data and `user_version` unchanged.
- [x] 1.2 Add `server/src/upgradeToIds.ts` with the row checks, which collect every bad row as table, id and reason without names or labels, as design.md "Bad rows stop the start" lists. Verify: `npm test -- server/src/upgradeToIds.test.ts` covers one test per reason, two bad rows reported together and no data changed.
- [x] 1.3 In the same module, convert a step 2 database as design.md "A step may be code" and "Working out the removed devices" describe, including the new table checks. Verify: `npm test -- server/src/upgradeToIds.test.ts` fills a step 2 database with mock rows and shows each log entry reads as before, for: names only in the change log in mixed capitals, a removed device, a removal with no registration, a hand-deleted device, two devices with the same label, a label holding " to ", and a surviving device with no log entry.

## 2. Switch the server to ids

- [x] 2.1 Add the step to the list in `server/src/db.ts` and update `server/src/db.test.ts` for version 3, including an upgrade from step 1. Verify: `npm test -- server/src/db.test.ts` passes.
- [x] 2.2 Write and read the change log by name id in `server/src/events.ts` and `server/src/app.ts`, keeping the answer's `editor` text. Verify: `npm test -- server/src/events.test.ts` and `npm test -- server/src/app.test.ts` pass, with their setup adding the names they use.
- [x] 2.3 Write and read the admin log by id in `server/src/names.ts`, composing `actor` and `target` as before. Verify: `npm test -- server/src/names.test.ts` passes, including a registration and removal that read the same afterwards.
- [x] 2.4 Mark a removed device instead of deleting it, overwrite its token hash, and require `removed_at IS NULL` in every query that means a live device, in `server/src/names.ts` and `server/src/devices.ts`. Verify: `npm test -- server/src/devices.test.ts` and `npm test -- server/src/names.test.ts` cover every scenario of "A removed device stays removed".
- [x] 2.5 Docs task: modified wiki/calendar-server/design.md, modified wiki/calendar-server/reference.md, modified wiki/change-log/design.md and modified wiki/device-access/design.md, for the ids, the kept removed devices and the upgrade step. Verify: `python scripts/check_docs.py` passes.

## 3. Updating a deployed calendar

- [x] 3.1 Docs task: added wiki/deployment/fixing-a-stopped-upgrade.md, with where to read the error, the SQL to see and fix a row for each reason, how to start again, and why fixing the row is safer than converting by hand (which also needs `PRAGMA user_version = 3`). List it in wiki/_Sidebar.md and link it in wiki/Home.md. Verify: each SQL statement on the page runs against a mock bad database under `.scratch/` and lets the upgrade finish, and `python scripts/check_docs.py` passes.
- [x] 3.2 Docs task: modified wiki/deployment/overview.md, for the update and the rollback that needs the backup, and modified wiki/deployment/adding-an-admin.md, so the query under "Check the result" leaves out removed devices. Verify: `npm test -- server/src/addingAnAdmin.test.ts` and `python scripts/check_docs.py` pass.
- [x] 3.3 List a `devices` row that breaks the table's shape rules as a bad row, with its own reason, in `server/src/upgradeToIds.ts`, and add it to wiki/deployment/fixing-a-stopped-upgrade.md. Verify: `npm test -- server/src/upgradeToIds.test.ts` and `python scripts/check_docs.py` pass.
- [x] 3.4 Docs task: modified wiki/deployment/design.md, so it no longer says an earlier release runs on an upgraded database. Verify: `python scripts/check_docs.py` passes.
- [x] 3.5 List a `change_log` or `admin_log` row with an unknown action as a bad row, and add the reason to the two design pages and the fixing page. Verify: `npm test -- server/src/upgradeToIds.test.ts` and `python scripts/check_docs.py` pass.

## 4. Whole-change check

- [x] 4.1 Run `npm run build` and `npm test`, and verify both exit with code 0.
- [x] 4.2 Start the built server on a mock step 2 database under `.scratch/`, and verify that it upgrades, that `GET /api/change-log` and the admin overview answer the same text as before, and that a database with a bad row makes it exit with the row listed.
