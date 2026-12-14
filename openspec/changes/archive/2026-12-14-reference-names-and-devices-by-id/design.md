# Design

## Context

See proposal.md for why. The relevant current state:

- `server/src/db.ts` holds the schema as a list of SQL steps tracked by `user_version`. There are two, and each runs in its own transaction.
- `change_log.editor`, `admin_log.actor` and `admin_log.target` are text. `target` is a name, a device label, or `"<label> to <name>"` for a registration.
- `removeDevice` in `names.ts` deletes the row. Names are never deleted or renamed.
- `addWaitingDevice` in `devices.ts` caps waiting devices by deleting rows with `name_id IS NULL`.
- better-sqlite3 enforces foreign keys by default. The `sqlite3` command line tool does not, so hand-written SQL can leave a `name_id` that points at nothing.
- The Pi steps have not been run, so existing data is expected to be development data. The upgrade still keeps all of it.

## Goals / Non-Goals

**Goals:**

- Each name and device label is stored in one row.
- The API answers stay the same, so `shared/` and `web/` do not change.

**Non-Goals:**

Listing removed devices anywhere, and pairing old admin-log entries with exactly the right device when two removed devices had the same label, which the old text cannot tell apart.

## Decisions

### Schema after step 3

| Table | Change |
| --- | --- |
| `names` | None |
| `devices` | Adds `removed_at` |
| `change_log` | `editor` becomes `editor_id`, not empty, referring to `names` |
| `admin_log` | `actor` becomes `actor_id`, referring to `names`; `target` becomes `target_name_id` and `target_device_id` |

A table check on `admin_log` requires `target_device_id` for the two device actions and `target_name_id` for the five name actions, with the other one empty. Two columns were chosen over one id whose meaning depends on the action, because only real columns can carry a foreign key.

The check on `devices` allows three shapes: waiting (code, no name, no label), registered (name and label, no code), and removed (`removed_at` and a label, no code, name optional). The name is optional only for a removed device, because a removal logged before this change recorded only the label.

The change log refers to a name and not to a device. Recording the device as well would store the name twice, since the device already determines it.

### Removing a device

`removeDevice` sets `removed_at` and overwrites `token_hash` with `removed-<id>`, which no SHA-256 hash can equal. A separate table of removed devices was rejected, because a log entry would then need to say which table it points into.

Every query that means a live device also requires `removed_at IS NULL`: the lookup by token, the re-read of the acting device, the list for the admin page, removal itself and the cap on waiting devices. The last one matters most: without it the cap would try to delete removed devices that have no name.

### The API composes the text

`listChangeLog` joins `names` and returns `editor` as before. `readOverview` joins `names` and `devices` and returns `actor` and `target` as before, building `"<label> to <name>"` for a registration. The event functions take the editor's name id, which `app.ts` already has on the request context.

### A step may be code

The list of steps in `db.ts` accepts a function as well as SQL text. Step 3 is a function in a new module, because pairing old removals with registrations is hard to read and test as SQL. It runs in one transaction with the version number, like the others.

The step runs in this order:

1. Check every row and collect the ones that cannot be converted. If there are any, throw.
2. Add the missing names from `change_log`, disabled.
3. Rebuild `devices`, copying every row.
4. Add the removed devices worked out from `admin_log`.
5. Rebuild `change_log` and `admin_log` with ids, then recreate the index.
6. Compare the row counts of both logs with the counts from before, and run SQLite's `foreign_key_check`.

SQLite cannot change a column or a table check in place, so a rebuild creates the new table, copies the rows, drops the old one and renames. `devices` is rebuilt before the new `admin_log` exists, so nothing refers to it while it is dropped.

### Working out the removed devices

A registration target is split at `" to "` followed by a stored name, matched exactly. No match, or more than one, is a bad row.

Registrations are first paired with devices that still exist, by label and name, newest first. A removal then takes the newest unpaired registration with the same label that is older than it. Pairing survivors first keeps a removal from closing the registration of a device that is still there.

- A removal with no registration left becomes a removed device with no name.
- A registration left unpaired, whose device was deleted by hand, becomes a removed device dated at the upgrade.

### Bad rows stop the start

A row is bad when a `devices` row is neither waiting (a code and its expiry, no name, no label) nor registered (a name and a label, no code, no expiry), a `devices.name_id` points at no name, an admin-log actor or name target is not a stored name, a registration target cannot be split, a change-log or admin-log action is unknown (an admin-log target is then not judged), or a name or label breaks the length rule of 1 to 60 characters. Guessing or dropping the row was rejected by the project owner.

The error lists each row as table, id and reason, without the name or label, so the log holds no personal data. The server exits, and on the Pi Docker keeps restarting it until the rows are fixed.

## Risks / Trade-offs

- [The calendar is down until a bad row is fixed] → all bad rows are reported at once, and the new wiki page gives the SQL for each reason.
- [An older release starts on an upgraded database and fails on its first write] → the update steps already begin with a backup; the rollback step says to restore it.
- [Two removed devices with the same label are paired the wrong way round] → both entries read the same either way.
- [A database from before device registration fails at step 3 after step 2 ran] → step 2 only adds tables, so the earlier release still works with it.
- [Names added by the upgrade fill the admin page] → they are tagged "Disabled"; an admin can enable one that belongs to a person.
- [A badge colour changes for an old name] → colour follows the order names were added, so a name that now gets a row takes that colour instead of one worked out from its text.

## Migration Plan

1. Back up the data folder as the deployment page says.
2. Update to the new release. Step 3 runs at start.
3. If the calendar does not start, read the container log and follow `wiki/deployment/fixing-a-stopped-upgrade.md`.

Rollback after a successful upgrade means setting the earlier `CALENDAR_VERSION` and restoring the backup. After a stopped upgrade it means setting the earlier version only.
