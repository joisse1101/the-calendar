# Fixing a stopped upgrade

This page says how to get the calendar to start when the upgrade of its database stops on a row. An upgrade runs in steps, and two of them can stop. The one that makes the change log and the admin log refer to names and devices by id stops on a row that it cannot convert without guessing. The one that makes an event's end optional stops on a reference that points at no row, such as a `name_id` with no name. A stopped step changes nothing, lists every such row and the calendar does not start. You correct the rows with SQL (database commands) and start it again.

| I want to | Do this |
| --- | --- |
| See which rows stopped the upgrade | [Read the error](#read-the-error) |
| Keep the calendar usable and fix the rows later | [Use the earlier release meanwhile](#use-the-earlier-release-meanwhile) |
| Correct the rows | [Get ready](#get-ready), then [Fix each reason](#fix-each-reason) |
| Correct rows listed as `points at no row` | [Get ready](#get-ready), then [A reference that points at no row](#a-reference-that-points-at-no-row) |
| Start the calendar again | [Start again](#start-again) |

## Read the error

On the Pi, Docker keeps restarting the stopped calendar, so the same error repeats in its log:

```sh
cd ~/calendar
sudo docker compose logs --tail 40 calendar
```

The error lists each row as its table, its id and the reason. It holds no names or labels:

```text
UpgradeBlockedError: The database cannot be upgraded until these rows are fixed:
  devices 1: name_id points at no name
  admin_log 1: actor is not a stored name
```

The step that makes ends optional starts its message with `Error:` instead, and gives each row's table and rowid (the number SQLite gives every row, which is its id in a table that has one):

```text
Error: The database cannot be upgraded until these rows are fixed:
  event_people 1: points at no row
```

One row can be listed twice, with two reasons. On a development machine the same error appears where `npm run dev` runs.

## Use the earlier release meanwhile

A stop of the step to ids needs no restore. The step undoes itself, so the database stays as the earlier release left it. A database from before device registration does gain the tables for names, devices and the admin log, because that step is saved separately before this one runs, and the earlier release still works with them.

A stop of the step that makes ends optional undoes that step only. The release just before it therefore runs on the database as it is. When the update skipped releases, the steps before this one are already saved, so an older release may need the [restore](overview.md#back-up-and-restore) of the backup made before the update.

Set `CALENDAR_VERSION` in `.env` to the earlier tag and [run that release](overview.md#go-back-to-an-earlier-release). A release from before device registration opens the calendar to everyone who can reach it. To fix the rows later, follow [Get ready](#get-ready) and [Fix each reason](#fix-each-reason), then set `CALENDAR_VERSION` back and [update](overview.md#update) again.

## Get ready

Stop the calendar and back up its data before you change a row, because a change made by hand cannot be undone:

```sh
cd ~/calendar
sudo docker compose stop calendar
sudo tar -czf ~/calendar-backup-before-fix-$(date +%s).tar.gz -C ~/calendar data
```

This backup has its own name, so it does not replace the one you made before the update. Install `sqlite3`, the command line tool that reads and writes the database, if the Pi does not have it:

```sh
sudo apt update
sudo apt install -y sqlite3
```

To run statements from this page, save them as `~/calendar/fix.sql` with `nano`, then run the file:

```sh
cd ~/calendar
if sudo test -f data/calendar.db; then
  sudo sqlite3 -bail -header -column data/calendar.db < fix.sql
else
  echo "No database at data/calendar.db, so nothing was changed"
fi
```

`sudo` is needed because the database belongs to the calendar's service account. The check for the file matters because `sqlite3` creates an empty database at a path that has none. If `CALENDAR_DATA_DIR` in `.env` names another folder, use that folder instead of `data` here and in the backup. `-bail` stops at the first error.

On a development machine, stop `npm run dev`, copy the database file aside and run `sqlite3 -bail -header -column server/data/calendar.db ".read .scratch/fix.sql"` from the repository root, or name the file that `DATABASE_FILE` points to. <!-- docs-check: ignore -->

## Fix each reason

Find each reason from your error below. In the statements, replace the ids with the ids from the error, and `alice`, `bob`, `carol` and the labels with your own values. A name or label must be 1 to 60 characters. Write an apostrophe inside a value twice, as in `'alice''s laptop'`.

Look at a row before you change it. To see the names that are stored:

```sql
SELECT id, name, is_admin, is_disabled FROM names ORDER BY id;
```

`sqlite3` does not check that a `name_id` points at a stored name, so a wrong id typed by hand is accepted. The statements below look the id up from the name instead.

| Table in the error | Reason | Fix |
| --- | --- | --- |
| `devices` | `device is neither waiting nor registered` | [A device that is half filled in](#a-device-that-is-half-filled-in) |
| `devices` | `name_id points at no name` | [A device without its name](#a-device-without-its-name) |
| `devices` | `label is not 1 to 60 characters` | [A device label](#a-device-label) |
| `admin_log` | `label is not 1 to 60 characters` | [A label in the admin log](#a-label-in-the-admin-log) |
| `change_log` | `editor is not 1 to 60 characters` | [An editor in the change log](#an-editor-in-the-change-log) |
| `change_log` | `action is not a known action` | [An unknown action in the change log](#an-unknown-action-in-the-change-log) |
| `admin_log` | `action is not a known action` | [An unknown action in the admin log](#an-unknown-action-in-the-admin-log) |
| `admin_log` | `actor is not a stored name` | [An actor that is not stored](#an-actor-that-is-not-stored) |
| `admin_log` | `target is not a stored name` | [A target that is not stored](#a-target-that-is-not-stored) |
| `admin_log` | `target cannot be split into a label and a stored name` | [A registration that cannot be split](#a-registration-that-cannot-be-split) |
| `names` | `name is not 1 to 60 characters` | [Rename a name](#rename-a-name) |

The upgrade pairs a device with its admin-log rows by its label and name. So when you change a label, use the same new label in the `devices` row and in every admin-log row about that device.

### A device that is half filled in

A waiting device has a code and the code's expiry time, and no name or label. A registered device has a name and a label, and no code or expiry time. This row is neither. See it:

```sql
SELECT id, name_id, label, code, code_expires_at FROM devices WHERE id = 1;
```

Deleting it is the safe fix, because it gives nobody access. A browser that still uses it shows a new code, and can be registered again:

```sql
DELETE FROM devices WHERE id = 1;
```

If you know whose registered device it is, you can register it instead. It then has that name's access, the admin right included:

```sql
UPDATE devices
SET name_id = (SELECT id FROM names WHERE name = 'alice'), label = 'alice laptop',
    code = NULL, code_expires_at = NULL
WHERE id = 1;
```

A name that is not stored ends in the error `CHECK constraint failed` and changes nothing. The same row can also be listed for its name or label, and either fix here settles those too.

### A device without its name

The device refers to a name that is not stored. See the row:

```sql
SELECT id, name_id, label, last_seen_at FROM devices WHERE id = 1;
```

If you know whose device it is, give it that name. The device then has that name's access, the admin right included:

```sql
UPDATE devices SET name_id = (SELECT id FROM names WHERE name = 'alice') WHERE id = 1;
```

A name that is not stored ends in the error `CHECK constraint failed` and changes nothing. If you do not know whose device it is, delete it. It then has to be registered again:

```sql
DELETE FROM devices WHERE id = 1;
```

### A device label

See the row, then give the device a label that fits:

```sql
SELECT id, name_id, label FROM devices WHERE id = 1;
UPDATE devices SET label = 'bob phone' WHERE id = 1;
```

### A label in the admin log

See the row:

```sql
SELECT id, actor, action, target, at FROM admin_log WHERE id = 1;
```

When `action` is `device_removed`, the target is the label alone:

```sql
UPDATE admin_log SET target = 'bob phone' WHERE id = 1;
```

When `action` is `device_registered`, the target is the label, ` to ` and the name, written with the same capitals as the stored name:

```sql
UPDATE admin_log SET target = 'bob phone to bob' WHERE id = 1;
```

### An editor in the change log

See the row, then give it an editor name:

```sql
SELECT id, editor, action, event_title, at FROM change_log WHERE id = 1;
UPDATE change_log SET editor = 'alice' WHERE id = 1;
```

A name that is not stored is added by the upgrade as a disabled name, so it does not have to exist. For several rows, write `WHERE id IN (1, 2)`.

### An unknown action in the change log

The action says what was done to the event, and must be `added`, `edited` or `removed`. See the row:

```sql
SELECT id, editor, action, event_title, at FROM change_log WHERE id = 1;
```

Give it the action that happened:

```sql
UPDATE change_log SET action = 'edited' WHERE id = 1;
```

### An unknown action in the admin log

The action must be `name_added`, `name_disabled`, `name_enabled`, `admin_given`, `admin_removed`, `device_registered` or `device_removed`. See the row:

```sql
SELECT id, actor, action, target, at FROM admin_log WHERE id = 1;
```

Give it the action that happened:

```sql
UPDATE admin_log SET action = 'name_disabled' WHERE id = 1;
```

The upgrade checks the target only once the action is known, because the action says what the target holds. So the next start may list the same row for its target.

### An actor that is not stored

See the row:

```sql
SELECT id, actor, action, target, at FROM admin_log WHERE id = 1;
```

To keep what the log says, add that name as a disabled name. This also fixes every other row that holds the same name, so add each name once:

```sql
INSERT INTO names (name, is_disabled) SELECT actor, 1 FROM admin_log WHERE id = 1;
```

If the text is only a mistyped form of a stored name, or is not 1 to 60 characters, change the row instead:

```sql
UPDATE admin_log SET actor = 'alice' WHERE id = 1;
```

### A target that is not stored

This is a row about a name, such as `name_disabled`. See it:

```sql
SELECT id, actor, action, target, at FROM admin_log WHERE id = 1;
```

To keep what the log says, add the name as a disabled name:

```sql
INSERT INTO names (name, is_disabled) SELECT target, 1 FROM admin_log WHERE id = 1;
```

Or point the row at the stored name it means:

```sql
UPDATE admin_log SET target = 'bob' WHERE id = 1;
```

### A registration that cannot be split

A registration's target is the device label, ` to ` and the name, as in `bob phone to bob`. The upgrade needs exactly one stored name to end it, with the same capitals. See the row and the stored names:

```sql
SELECT id, actor, action, target, at FROM admin_log WHERE id = 1;
SELECT id, name FROM names ORDER BY id;
```

If no stored name ends the target, either correct the target:

```sql
UPDATE admin_log SET target = 'bob phone to bob' WHERE id = 1;
```

or add the missing name as a disabled name, typed as the target ends:

```sql
INSERT INTO names (name, is_disabled) VALUES ('carol', 1);
```

If two stored names end the target, one of them holds ` to ` itself. With the names `bob` and `mum to bob`, the target `Gift to mum to bob` could be either. When the row means `bob`, change the label everywhere it appears:

```sql
UPDATE admin_log SET target = 'Gift for mum to bob' WHERE id = 1;
UPDATE admin_log SET target = 'Gift for mum' WHERE action = 'device_removed' AND target = 'Gift to mum';
UPDATE devices SET label = 'Gift for mum' WHERE label = 'Gift to mum';
```

When the row means `mum to bob`, no label can make it clear, so [rename that name](#rename-a-name).

### Rename a name

Use this for a name that is not 1 to 60 characters, or that makes a registration unclear. The logs hold names as text until the upgrade, so the script changes them together with the name. Replace `3` with the id of the name and `carol` with its new name, which no other name may have.

```sql
CREATE TEMP TABLE renaming AS SELECT name AS old, 'carol' AS new FROM names WHERE id = 3;

BEGIN IMMEDIATE;
UPDATE change_log SET editor = (SELECT new FROM renaming)
  WHERE editor = (SELECT old FROM renaming) COLLATE NOCASE;
UPDATE admin_log SET actor = (SELECT new FROM renaming)
  WHERE actor = (SELECT old FROM renaming) COLLATE NOCASE;
UPDATE admin_log SET target = (SELECT new FROM renaming)
  WHERE action NOT IN ('device_registered', 'device_removed')
    AND target = (SELECT old FROM renaming) COLLATE NOCASE;
UPDATE admin_log
  SET target = substr(target, 1, length(target) - length((SELECT old FROM renaming)))
    || (SELECT new FROM renaming)
  WHERE action = 'device_registered'
    AND substr(target, -4 - length((SELECT old FROM renaming))) = ' to ' || (SELECT old FROM renaming);
UPDATE names SET name = (SELECT new FROM renaming) WHERE id = 3;
COMMIT;

DROP TABLE temp.renaming;
```

The script rewrites every registration that ends in ` to ` and the old name. So fix any registration that means a shorter name first, as in the `bob` case above.

## A reference that points at no row

The calendar checks references between tables, and `sqlite3` does not, so such a row usually comes from SQL typed by hand. Run the `SELECT` for your table with the rowid from the error, then the fix below it. A row listed twice has two references that point at nothing.

For `event_people`, which holds who an event is for, point the row at a stored name or delete it. An event with no row left is for Everyone:

```sql
SELECT rowid, event_id, name_id FROM event_people WHERE rowid = 1;
UPDATE event_people SET name_id = (SELECT id FROM names WHERE name = 'alice') WHERE rowid = 1;
DELETE FROM event_people WHERE rowid = 1;
```

Run either the `UPDATE` or the `DELETE`, not both. For `devices`, give the device a stored name as in [A device without its name](#a-device-without-its-name), and do not delete it, because the admin log may refer to it. For `change_log`, give the row a stored editor:

```sql
SELECT id, editor_id, action, event_title, at FROM change_log WHERE id = 1;
UPDATE change_log SET editor_id = (SELECT id FROM names WHERE name = 'alice') WHERE id = 1;
```

For `admin_log`, see which of `actor_id`, `target_name_id` and `target_device_id` has no match in `names` or `devices`:

```sql
SELECT id, actor_id, action, target_name_id, target_device_id, at FROM admin_log WHERE id = 1;
SELECT id, name FROM names ORDER BY id;
SELECT id, label FROM devices ORDER BY id;
```

Then run only the statement for that column:

```sql
UPDATE admin_log SET actor_id = (SELECT id FROM names WHERE name = 'alice') WHERE id = 1;
UPDATE admin_log SET target_name_id = (SELECT id FROM names WHERE name = 'bob') WHERE id = 1;
UPDATE admin_log SET target_device_id = 2 WHERE id = 1;
```

## Start again

```sh
cd ~/calendar
sudo docker compose start calendar
sudo docker compose logs --since 1m calendar
```

The upgrade runs again from the beginning. The log shows a line with `"event":"listening"` when the calendar has started. If it lists rows again, stop the calendar and fix those too. Delete `~/calendar/fix.sql` when you are done.

A different error, without a list of rows, is not covered by this page. [Use the earlier release](#use-the-earlier-release-meanwhile) and report it.

## Why fix the row instead of converting by hand

Correcting a row is one small change, and the upgrade then does the rest and checks it: it runs as one piece, compares the number of log rows before and after, and checks that every id points at a stored row. Converting the database by hand means rebuilding three tables, working out which devices were removed and doing without those checks.

A hand conversion also has to set the database's version number with `PRAGMA user_version = 3`. Without it the calendar runs the upgrade again on tables that are already converted, and does not start.

## Checked and unchecked

Checked on a development machine with mock databases: every SQL statement on this page ran in SQLite with references between tables not enforced, as in `sqlite3`, and the upgrade then finished. The error above has the form that a server built from this code printed for such a database, without the stack trace and the second copy of the list that follow it.

The statements under [A reference that points at no row](#a-reference-that-points-at-no-row) ran on a mock database through the library the server uses, and the step then finished.

Unchecked: nothing on this page was run on a Raspberry Pi or with the `sqlite3` command line tool, and the `docker compose` commands were not run.
